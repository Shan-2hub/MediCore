import {test,expect} from '@playwright/test';
test('registration screen renders real account form',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'Create patient account'})).toBeVisible();await page.getByRole('button',{name:'Create patient account'}).click();await expect(page.getByPlaceholder('Full name')).toBeVisible();});
