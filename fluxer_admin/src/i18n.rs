// SPDX-License-Identifier: AGPL-3.0-or-later

use axum::{
    body::{Body, to_bytes},
    http::{HeaderMap, header},
    response::Response,
};
use std::{borrow::Cow, collections::HashMap, sync::OnceLock};

/// Cookie storing an explicit admin-panel language override. When absent the
/// language follows the signed-in admin account's `locale`.
pub const LOCALE_COOKIE_NAME: &str = "admin_locale";
pub const LOCALE_COOKIE_MAX_AGE_SECONDS: u64 = 31_536_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Locale {
    EnUs,
    ZhCn,
}

impl Locale {
    pub fn from_code(value: Option<&str>) -> Self {
        match value {
            Some(code) if is_chinese_locale(code) => Locale::ZhCn,
            _ => Locale::EnUs,
        }
    }

    pub fn code(self) -> &'static str {
        match self {
            Locale::ZhCn => "zh-CN",
            Locale::EnUs => "en-US",
        }
    }

    pub fn is_zh(self) -> bool {
        matches!(self, Locale::ZhCn)
    }
}

fn is_chinese_locale(code: &str) -> bool {
    code.trim().to_ascii_lowercase().starts_with("zh")
}

static ZH_DICT: OnceLock<HashMap<&'static str, &'static str>> = OnceLock::new();
const ZH_TSV: &str = include_str!("../i18n/zh-CN.tsv");

fn zh_dict() -> &'static HashMap<&'static str, &'static str> {
    ZH_DICT.get_or_init(|| {
        let mut map = HashMap::new();
        for line in ZH_TSV.lines() {
            let line = line.trim_end_matches('\r');
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if let Some((en, zh)) = line.split_once('\t') {
                let en = en.trim();
                let zh = zh.trim();
                if !en.is_empty() && !zh.is_empty() {
                    map.insert(en, zh);
                }
            }
        }
        map
    })
}

fn normalize_key(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for (index, word) in text.split_whitespace().enumerate() {
        if index > 0 {
            out.push(' ');
        }
        out.push_str(word);
    }
    out
}

fn lookup_translation(normalized: &str) -> Option<Cow<'static, str>> {
    if let Some(hit) = zh_dict().get(normalized) {
        return Some(Cow::Borrowed(hit));
    }
    dynamic_translation(normalized).map(Cow::Owned)
}

/// Translations for strings built at runtime with counts or ids, e.g. pager
/// labels. Returns the full translated sentence.
fn dynamic_translation(text: &str) -> Option<String> {
    if let Some(rest) = text.strip_prefix("Page ") {
        if let Some((current, total)) = rest.split_once(" of ") {
            if !current.is_empty()
                && !total.is_empty()
                && current.chars().all(|c| c.is_ascii_digit())
                && total.chars().all(|c| c.is_ascii_digit())
            {
                return Some(format!("第 {current} 页，共 {total} 页"));
            }
        }
    }
    if let Some(rest) = text.strip_prefix("Showing ") {
        // "Showing 1–50 of 200" / "Showing 1-50 of 200"
        if let Some((range, total)) = rest.split_once(" of ") {
            if total.chars().all(|c| c.is_ascii_digit()) {
                if let Some((start, end)) = range.split_once('–').or_else(|| range.split_once('-')) {
                    if start.chars().all(|c| c.is_ascii_digit()) && end.chars().all(|c| c.is_ascii_digit()) {
                        return Some(format!("显示第 {start}–{end} 条，共 {total} 条"));
                    }
                }
            }
        }
    }
    // "Showing 50 of 85 entries"
    if let Some(rest) = text.strip_prefix("Showing ") {
        if let Some((shown, total)) = rest.split_once(" of ") {
            if let Some(total) = total.strip_suffix(" entries") {
                if is_digits(shown) && is_digits(total) {
                    return Some(format!("显示 {shown} 条，共 {total} 条"));
                }
            }
        }
    }
    // Page titles: "<Page> ~ ReOverChat Admin"
    if let Some((page, suffix)) = text.split_once(" ~ ") {
        if suffix.ends_with(" Admin") {
            if let Some(zh) = zh_dict().get(page.trim()) {
                return Some(format!("{zh} ~ {suffix}"));
            }
        }
    }
    // "{name}'s avatar"
    if let Some(name) = text.strip_suffix("'s avatar") {
        if !name.is_empty() {
            return Some(format!("{name} 的头像"));
        }
    }
    // "4 users on this instance"
    if let Some(count) = text.strip_suffix(" users on this instance") {
        if is_digits(count) {
            return Some(format!("本实例共 {count} 位用户"));
        }
    }
    // "21 jobs"
    if let Some(count) = text.strip_suffix(" jobs") {
        if is_digits(count) {
            return Some(format!("{count} 个任务"));
        }
    }
    // Login page title and sign-in buttons.
    if let Some(rest) = text.strip_prefix("Login ~ ") {
        return Some(format!("登录 ~ {rest}"));
    }
    if text == "Sign in with single sign-on" {
        return Some("使用单点登录".to_owned());
    }
    if let Some(rest) = text.strip_prefix("Sign in with ") {
        if !rest.is_empty() {
            return Some(format!("使用 {rest} 登录"));
        }
    }
    // Ban management composites: "Ban IP/CIDR", "Unban Email", "Check … Ban Status", "Remove … Ban".
    if let Some(rest) = text.strip_prefix("Ban ") {
        if let Some(zh) = zh_dict().get(rest.trim()) {
            return Some(format!("封禁 {zh}"));
        }
    }
    if let Some(rest) = text.strip_prefix("Unban ") {
        if let Some(zh) = zh_dict().get(rest.trim()) {
            return Some(format!("解除封禁 {zh}"));
        }
    }
    if let Some(rest) = text.strip_prefix("Check ").and_then(|r| r.strip_suffix(" Ban Status")) {
        if let Some(zh) = zh_dict().get(rest.trim()) {
            return Some(format!("查询 {zh} 封禁状态"));
        }
    }
    if let Some(rest) = text.strip_prefix("Remove ").and_then(|r| r.strip_suffix(" Ban")) {
        if let Some(zh) = zh_dict().get(rest.trim()) {
            return Some(format!("移除 {zh} 封禁"));
        }
    }
    // "Pending Applications (0)"
    if let Some(rest) = text.strip_prefix("Pending Applications (") {
        if let Some(count) = rest.strip_suffix(')') {
            if is_digits(count) {
                return Some(format!("待审核申请（{count}）"));
            }
        }
    }
    // "0 groups of reports about the same user, webhook or community"
    for (singular, plural) in [
        (
            " group of reports about the same user, webhook or community",
            " groups of reports about the same user, webhook or community",
        ),
    ] {
        if let Some(count) = text.strip_suffix(plural).or_else(|| text.strip_suffix(singular)) {
            if is_digits(count) {
                return Some(format!("关于同一用户、Webhook 或社区的举报共 {count} 组"));
            }
        }
    }
    None
}

fn is_digits(value: &str) -> bool {
    !value.is_empty() && value.chars().all(|c| c.is_ascii_digit())
}

pub fn cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    let cookie_header = headers.get(header::COOKIE)?.to_str().ok()?;
    let prefix = format!("{name}=");
    cookie_header
        .split(';')
        .map(str::trim)
        .find_map(|pair| pair.strip_prefix(&prefix))
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

/// Resolves the admin UI language: an explicit cookie choice wins, otherwise
/// the account locale decides, otherwise English.
pub fn resolve_locale(cookie: Option<&str>, account_locale: Option<&str>) -> Locale {
    match cookie.map(str::trim).filter(|value| !value.is_empty()) {
        Some(value) => Locale::from_code(Some(value)),
        None => Locale::from_code(account_locale),
    }
}

pub fn locale_cookie_header(locale: Locale, secure: bool) -> String {
    let secure_attr = if secure { "; Secure" } else { "" };
    format!(
        "{LOCALE_COOKIE_NAME}={}; Path=/; Max-Age={LOCALE_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax; HttpOnly{secure_attr}",
        locale.code()
    )
}

/// Rewrites an HTML document or fragment for the requested locale. English
/// leaves the markup untouched. Text nodes and a small set of human-facing
/// attributes (placeholder, title, aria-label, alt, ...) are matched against
/// the embedded dictionary; anything unknown falls back to the original
/// English text so no key can leak or render blank.
pub fn translate_html(html: &str, locale: Locale) -> Cow<'_, str> {
    if !locale.is_zh() {
        return Cow::Borrowed(html);
    }
    let mut out = String::with_capacity(html.len() + html.len() / 8);
    let mut rest = html;
    while !rest.is_empty() {
        if rest.starts_with("<!--") {
            let end = rest.find("-->").map_or(rest.len(), |p| p + 3);
            out.push_str(&rest[..end]);
            rest = &rest[end..];
            continue;
        }
        if let Some(tag_start) = rest.find('<') {
            if tag_start > 0 {
                out.push_str(&translate_text_node(&rest[..tag_start]));
                rest = &rest[tag_start..];
            }
        } else {
            out.push_str(&translate_text_node(rest));
            break;
        }
        // rest starts with '<'
        if let Some(raw_end) = raw_text_end(rest) {
            out.push_str(&rest[..raw_end]);
            rest = &rest[raw_end..];
            continue;
        }
        let tag_end = find_tag_end(rest);
        let tag = &rest[..tag_end];
        out.push_str(&translate_tag(tag));
        rest = &rest[tag_end..];
    }
    Cow::Owned(out)
}

/// For `<script>` / `<style>` elements, returns the byte index just past the
/// closing tag so their contents are copied verbatim.
fn raw_text_end(html: &str) -> Option<usize> {
    let lower = html.as_bytes();
    if lower.len() < 7 {
        return None;
    }
    let name = if html.starts_with("<script") && is_tag_name_end(lower, 7) {
        "script"
    } else if html.starts_with("<style") && is_tag_name_end(lower, 6) {
        "style"
    } else {
        return None;
    };
    let open_end = find_tag_end(html);
    let search = html[open_end..].to_ascii_lowercase();
    let closing = format!("</{name}");
    let rel = search.find(&closing)?;
    let after = open_end + rel;
    Some(find_tag_end(&html[after..]) + after)
}

fn is_tag_name_end(bytes: &[u8], index: usize) -> bool {
    matches!(bytes.get(index), Some(b'>') | Some(b' ') | Some(b'\n') | Some(b'\t') | Some(b'\r'))
}

/// Finds the `>` that closes a tag, skipping over quoted attribute values.
fn find_tag_end(html: &str) -> usize {
    let bytes = html.as_bytes();
    let mut quote: Option<u8> = None;
    for (index, &byte) in bytes.iter().enumerate().skip(1) {
        match quote {
            Some(q) => {
                if byte == q {
                    quote = None;
                }
            }
            None => match byte {
                b'"' | b'\'' => quote = Some(byte),
                b'>' => return index + 1,
                _ => {}
            },
        }
    }
    html.len()
}

fn tag_name(tag: &str) -> String {
    let inner = tag.trim_start_matches('<');
    let end = inner
        .find(|c: char| c.is_whitespace() || c == '>' || c == '/')
        .unwrap_or(inner.len());
    inner[..end].to_ascii_lowercase()
}

fn translate_tag(tag: &str) -> String {
    let lower = tag.to_ascii_lowercase();
    let name = tag_name(tag);
    let is_submit_input =
        name == "input" && (lower.contains("type=\"submit\"") || lower.contains("type='submit'")
            || lower.contains("type=\"button\"") || lower.contains("type='button'"));
    let mut out = String::with_capacity(tag.len());
    let bytes = tag.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        let byte = bytes[i];
        if byte == b'=' {
            // scan attribute value after '='
            out.push('=');
            i += 1;
            while i < bytes.len() && (bytes[i] == b' ' || bytes[i] == b'\t') {
                out.push(bytes[i] as char);
                i += 1;
            }
            if i < bytes.len() && (bytes[i] == b'"' || bytes[i] == b'\'') {
                let quote = bytes[i];
                let start = i + 1;
                let end = tag[start..].find(quote as char).map_or(tag.len(), |p| start + p);
                let value = &tag[start..end];
                let attr_name = trailing_attr_name(&out);
                let translated = if should_translate_attr(attr_name, is_submit_input) {
                    translate_attr_value(value)
                } else {
                    Cow::Borrowed(value)
                };
                out.push(quote as char);
                out.push_str(&translated);
                if end < tag.len() {
                    out.push(quote as char);
                    i = end + 1;
                } else {
                    i = end;
                }
                continue;
            }
            continue;
        }
        // Copy one UTF-8 char.
        let ch = tag[i..].chars().next().unwrap();
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

fn trailing_attr_name(prefix: &str) -> &str {
    // prefix ends with '='; walk back over whitespace then the attribute name
    let trimmed = prefix.trim_end_matches(|c: char| c == '=' || c.is_whitespace());
    let end = trimmed.len();
    let start = trimmed
        .rfind(|c: char| c.is_whitespace() || c == '<' || c == '/')
        .map_or(0, |p| p + 1);
    &trimmed[start..end]
}

fn should_translate_attr(name: &str, is_submit_input: bool) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        "placeholder" | "title" | "aria-label" | "alt" | "data-confirm" | "data-confirm-title"
            | "data-tooltip" | "data-empty-label"
    ) || (name.eq_ignore_ascii_case("value") && is_submit_input)
}

fn translate_attr_value(value: &str) -> Cow<'_, str> {
    let decoded = decode_entities(value);
    let normalized = normalize_key(&decoded);
    if normalized.is_empty() {
        return Cow::Borrowed(value);
    }
    match lookup_translation(&normalized) {
        Some(zh) => Cow::Owned(escape_html(&zh, true)),
        None => Cow::Borrowed(value),
    }
}

fn translate_text_node(node: &str) -> Cow<'_, str> {
    if !node.chars().any(|c| c.is_alphabetic()) {
        return Cow::Borrowed(node);
    }
    // Keep leading/trailing whitespace so inline layout is preserved.
    let trimmed_start = node.trim_start();
    let leading_len = node.len() - trimmed_start.len();
    let trimmed = trimmed_start.trim_end();
    if trimmed.is_empty() {
        return Cow::Borrowed(node);
    }
    let decoded = decode_entities(trimmed);
    let normalized = normalize_key(&decoded);
    if normalized.is_empty() {
        return Cow::Borrowed(node);
    }
    match lookup_translation(&normalized) {
        Some(zh) => {
            let mut out = String::with_capacity(node.len() + zh.len());
            out.push_str(&node[..leading_len]);
            out.push_str(&escape_html(&zh, false));
            out.push_str(&node[leading_len + trimmed.len()..]);
            Cow::Owned(out)
        }
        None => Cow::Borrowed(node),
    }
}

fn decode_entities(text: &str) -> String {
    if !text.contains('&') {
        return text.to_owned();
    }
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(pos) = rest.find('&') {
        out.push_str(&rest[..pos]);
        let after = &rest[pos..];
        let Some(semi) = after.find(';').filter(|index| *index <= 12) else {
            out.push('&');
            rest = &after[1..];
            continue;
        };
        let entity = &after[1..semi];
        let replacement = match entity {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" | "#39" => Some('\''),
            "nbsp" => Some('\u{00A0}'),
            _ if entity.starts_with("#x") || entity.starts_with("#X") => {
                u32::from_str_radix(&entity[2..], 16).ok().and_then(char::from_u32)
            }
            _ if entity.starts_with('#') => entity[1..].parse::<u32>().ok().and_then(char::from_u32),
            _ => None,
        };
        match replacement {
            Some(ch) => {
                out.push(ch);
                rest = &after[semi + 1..];
            }
            None => {
                out.push('&');
                rest = &after[1..];
            }
        }
    }
    out.push_str(rest);
    out
}

fn escape_html(text: &str, attr: bool) -> String {
    let mut out = String::with_capacity(text.len() + 8);
    for ch in text.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => {
                if attr {
                    out.push_str("&#39;");
                } else {
                    out.push('\'');
                }
            }
            _ => out.push(ch),
        }
    }
    out
}

/// Translates an HTML response body when the admin UI language is Chinese.
/// Non-HTML responses are returned unchanged.
pub async fn localize_response(response: Response, locale: Locale) -> Response {
    if !locale.is_zh() {
        return response;
    }
    let is_html = response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.to_ascii_lowercase().starts_with("text/html"));
    if !is_html {
        return response;
    }
    let (mut parts, body) = response.into_parts();
    let Ok(bytes) = to_bytes(body, 64 * 1024 * 1024).await else {
        return Response::from_parts(parts, Body::empty());
    };
    let text = String::from_utf8_lossy(&bytes);
    let translated = translate_html(&text, locale);
    match translated {
        Cow::Borrowed(_) => {
            parts.headers.remove(header::CONTENT_LENGTH);
            Response::from_parts(parts, Body::from(bytes))
        }
        Cow::Owned(html) => {
            parts.headers.remove(header::CONTENT_LENGTH);
            Response::from_parts(parts, Body::from(html))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn translate_html_keeps_markup_and_replaces_text_and_attributes() {
        let html = r#"<div class="x" title="Log out">Logout <span>Users</span></div><script>var a = "Logout";</script>"#;
        let out = translate_html(html, Locale::ZhCn);
        assert!(out.contains("title=\"退出登录\""));
        assert!(out.contains("退出登录"));
        assert!(out.contains("用户"));
        assert!(out.contains("var a = \"Logout\";"));
    }

    #[test]
    fn unknown_strings_fall_back_to_english() {
        let html = "<p>Something untranslated</p>";
        let out = translate_html(html, Locale::ZhCn);
        assert_eq!(out.as_ref(), html);
    }

    #[test]
    fn resolves_locale_precedence() {
        assert_eq!(resolve_locale(Some("en-US"), Some("zh-CN")), Locale::EnUs);
        assert_eq!(resolve_locale(None, Some("zh-CN")), Locale::ZhCn);
        assert_eq!(resolve_locale(None, None), Locale::EnUs);
    }

    #[test]
    fn dynamic_pager_labels_translate() {
        assert_eq!(
            dynamic_translation("Page 2 of 5").as_deref(),
            Some("第 2 页，共 5 页")
        );
        assert_eq!(
            dynamic_translation("Showing 1–50 of 200").as_deref(),
            Some("显示第 1–50 条，共 200 条")
        );
    }
}
