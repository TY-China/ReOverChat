// SPDX-License-Identifier: AGPL-3.0-or-later

import {Config} from '@app/api/Config';

const BRAND_PRODUCT_NAME = 'ReOverChat';
// Self-hosted instances used to fall back to the bare hostname when the
// product name was left at the upstream default. ReOverChat is itself a
// brand, so only an empty name (or the legacy upstream name, which should not
// be shown to users) counts as unbranded.
const LEGACY_UNBRANDED_PRODUCT_NAME = 'Fluxer';

let cachedProductName: string | null = null;

export function getDefaultProductName(): string {
	return Config.instance.branding.productName || BRAND_PRODUCT_NAME;
}

export function getInstanceProductName(): string {
	const productName = cachedProductName ?? getDefaultProductName();
	if (Config.instance.selfHosted && isUnbrandedProductName(productName)) {
		return new URL(Config.endpoints.webApp).hostname;
	}
	return productName;
}

export function setCachedProductName(productName: string | null): void {
	cachedProductName = productName;
}

function isUnbrandedProductName(productName: string): boolean {
	const normalized = productName.trim().toLowerCase();
	return normalized === '' || normalized === LEGACY_UNBRANDED_PRODUCT_NAME.toLowerCase();
}
