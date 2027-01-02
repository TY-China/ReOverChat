// SPDX-License-Identifier: AGPL-3.0-or-later

import type {APIRoute} from 'astro';
import {installerScriptResponse, powershellInstaller} from '@/installer/Installer';

export const prerender = true;

export const GET: APIRoute = () => installerScriptResponse(powershellInstaller);
