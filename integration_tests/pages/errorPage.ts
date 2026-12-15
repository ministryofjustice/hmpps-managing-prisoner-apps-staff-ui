import { expect, Page } from '@playwright/test'
import AbstractPage, { PageElement } from './abstractPage'

export default class ErrorPage extends AbstractPage {
  constructor(page: Page) {
    super(page, 'Error')
  }

  async checkOnPage(): Promise<void> {
    await expect(this.errorMessage()).toBeVisible()
  }

  errorMessage(): PageElement {
    return this.page.locator('main .govuk-heading-l')
  }
}
