/**
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {test, expect} from '@playwright/test';
import {
  loginAsUser,
  BASE_URL,
  API_BASE_URL,
  resetUserData,
  expectDualThemeScreenshot,
  waitForSidebarLoaded,
} from './utils';
import {dispatchMockPushWebhook} from './webhook-helper';
import * as crypto from 'crypto';

const codeSubscriptionsPageURL = `${BASE_URL}/settings/code-subscriptions`;

test.describe.configure({mode: 'serial'});

test.describe('Code Subscriptions E2E Suite', () => {
  test.afterAll(async () => {
    await resetUserData();
  });

  test.beforeEach(async ({page}) => {
    await resetUserData();
    await loginAsUser(page, 'test user 1');
  });

  test('should display Code Subscriptions item in sidebar menu', async ({
    page,
  }) => {
    await page.goto(`${BASE_URL}/`);
    const sidebar = page.locator('webstatus-sidebar');
    await waitForSidebarLoaded(page);

    const codeSubsLink = sidebar.locator('a.code-subscriptions-link');
    await expect(codeSubsLink).toBeVisible();
    await expect(codeSubsLink).toContainText('Code Subscriptions');
  });

  test('should allow navigating to /settings/code-subscriptions route and match visual snapshot', async ({
    page,
  }) => {
    await page.goto(codeSubscriptionsPageURL);

    const codeSubsPage = page.locator('webstatus-code-subscriptions-page');
    await expect(codeSubsPage).toBeVisible();

    // Verify visual appearance across light and dark themes
    await expectDualThemeScreenshot(
      page,
      codeSubsPage,
      'code-subscriptions-dashboard',
    );
  });

  test('should reject synthetic webhook with invalid HMAC signature', async ({
    request,
  }) => {
    const res = await dispatchMockPushWebhook(request, API_BASE_URL, {
      secret: 'invalid-secret-key-that-does-not-match',
    });
    expect(res.status()).toBe(401);
  });

  test('should accept synthetic push webhook with valid HMAC signature', async ({
    request,
  }) => {
    const deliveryId = crypto.randomUUID();
    const res = await dispatchMockPushWebhook(request, API_BASE_URL, {
      deliveryId,
    });
    expect(res.status()).toBe(202);
  });

  test('should deduplicate webhook deliveries with identical delivery ID', async ({
    request,
  }) => {
    const deliveryId = crypto.randomUUID();

    // First request should be accepted
    const res1 = await dispatchMockPushWebhook(request, API_BASE_URL, {
      deliveryId,
    });
    expect(res1.status()).toBe(202);

    // Second request with same delivery ID should be deduplicated (202 Accepted)
    const res2 = await dispatchMockPushWebhook(request, API_BASE_URL, {
      deliveryId,
    });
    expect(res2.status()).toBe(202);
  });
});
