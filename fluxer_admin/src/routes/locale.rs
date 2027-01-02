// SPDX-License-Identifier: AGPL-3.0-or-later

use crate::{
    i18n::{self, Locale},
    middleware::auth::AuthContext,
    state::AppState,
};
use axum::{
    Extension, Form, Router,
    extract::State,
    http::{HeaderMap, HeaderValue, header},
    response::{IntoResponse, Redirect, Response},
    routing::post,
};
use serde::Deserialize;

const SETTINGS_UPDATE_PATH: &str = "/users/@me/settings";

#[derive(Deserialize)]
pub struct LocaleForm {
    pub locale: Option<String>,
}

pub fn router() -> Router<AppState> {
    Router::new().route("/locale", post(set_locale))
}

async fn set_locale(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthContext>,
    headers: HeaderMap,
    Form(form): Form<LocaleForm>,
) -> Response {
    let requested = form.locale.unwrap_or_default();
    let locale = match requested.trim() {
        "en-US" | "en" => Locale::EnUs,
        "zh-CN" | "zh" => Locale::ZhCn,
        other => Locale::from_code(Some(other)),
    };
    let config = state.config();
    sync_account_locale(state.http_client(), config, &auth.session.access_token, locale).await;

    let target = redirect_target(&headers, config);
    let mut response = Redirect::to(&target).into_response();
    if let Ok(value) = HeaderValue::from_str(&i18n::locale_cookie_header(locale, config.secure_cookies()))
    {
        response.headers_mut().append(header::SET_COOKIE, value);
    }
    response
}

/// Best effort: keep the account locale in sync so other surfaces and future
/// admin sessions follow the selected language. The per-browser cookie already
/// makes the switch take effect immediately even when this call fails.
async fn sync_account_locale(
    http_client: &reqwest::Client,
    config: &crate::config::AdminConfig,
    access_token: &str,
    locale: Locale,
) {
    let url = format!("{}{SETTINGS_UPDATE_PATH}", config.api_endpoint);
    let request = crate::api::client::with_proxy_client_ip_header(http_client.patch(&url), config)
        .header("Authorization", format!("Bearer {access_token}"))
        .json(&serde_json::json!({"locale": locale.code()}));
    match request.send().await {
        Ok(response) if response.status().is_success() => {}
        Ok(response) => {
            tracing::warn!(status = %response.status(), "failed to sync admin locale to account settings");
        }
        Err(error) => {
            tracing::warn!(%error, "failed to sync admin locale to account settings");
        }
    }
}

fn redirect_target(headers: &HeaderMap, config: &crate::config::AdminConfig) -> String {
    let base = &config.base_path;
    let fallback = format!("{base}/");
    let Some(referer) = headers
        .get(header::REFERER)
        .and_then(|value| value.to_str().ok())
    else {
        return fallback;
    };
    let Ok(url) = url::Url::parse(referer) else {
        return fallback;
    };
    if url.path() == "/locale" || url.path().ends_with("/locale") {
        return fallback;
    }
    let mut path = url.path().to_owned();
    if let Some(query) = url.query() {
        path.push('?');
        path.push_str(query);
    }
    if base.is_empty() || path.starts_with(base) {
        path
    } else {
        fallback
    }
}
