import { Page } from '@playwright/test'
import AbstractPage, { PageElement } from './abstractPage'

export default class ViewApplicationPage extends AbstractPage {
  constructor(page: Page) {
    // Extract the application type name from the h1
    super(page, '')
  }

  async checkOnPage(): Promise<void> {
    // Verify we're on a view application page by checking for the expected sections
    await this.page.locator('.moj-sub-navigation').waitFor()
  }

  heading(name: string): PageElement {
    return this.page.getByRole('heading', { level: 1, name })
  }

  statusTag(): PageElement {
    return this.page.locator('main .govuk-tag')
  }

  applicationTab(): PageElement {
    return this.page.getByRole('link', { name: 'Application', exact: true })
  }

  pageTitle(): Promise<string> {
    return this.page.title()
  }

  applicationType(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has-text("Application type") .govuk-summary-list__value')
  }

  applicationStatus(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has-text("Status") .govuk-summary-list__value')
  }

  overdueBanner(): PageElement {
    return this.page.getByRole('region', { name: /Application overdue/ })
  }

  department(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has-text("Department") .govuk-summary-list__value')
  }

  applicationDetails(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has(dt:text-is("Details")) .govuk-summary-list__value')
  }

  changeApplicationDetails(): PageElement {
    return this.page.getByRole('link', { name: 'Change reason' })
  }

  async applicationDetailsSnapshot(): Promise<{ department: string; details: string }> {
    return {
      department: (await this.department().innerText()).trim(),
      details: (await this.applicationDetails().innerText()).trim(),
    }
  }

  forwardingConfirmation(department: string): PageElement {
    return this.page.getByText(`Application forwarded to ${department}`, { exact: true })
  }

  prisonerName(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has-text("Prisoner") .govuk-summary-list__value')
  }

  prisonerCellLocation(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has-text("Location") .govuk-summary-list__value')
  }

  firstNightCentre(): PageElement {
    return this.page.locator(
      '.govuk-summary-list__row:has(dt:text-is("First night or early days centre")) .govuk-summary-list__value',
    )
  }

  submittedOn(): PageElement {
    return this.page.locator('.govuk-summary-list__row:has(dt:text-is("Date")) .govuk-summary-list__value')
  }

  markAsInProgress(): PageElement {
    return this.page.getByRole('button', { name: 'Mark as in progress' })
  }

  inProgressConfirmation(): PageElement {
    return this.page.getByText('Application now in progress', { exact: true })
  }

  markAsClosed(): PageElement {
    return this.page
      .getByRole('button', { name: 'Mark as closed' })
      .or(this.page.getByRole('link', { name: 'Mark as closed' }))
  }

  forwardApplication(): PageElement {
    return this.page.getByRole('button', { name: 'Forward to another department' })
  }

  commentsTab(): PageElement {
    return this.page.locator('.moj-sub-navigation__link[href$="/comments"]')
  }

  messagesTab(): PageElement {
    return this.page.locator('.moj-sub-navigation__link[href$="/messages"]')
  }

  printReplyButton(): PageElement {
    return this.page.getByRole('button', { name: 'Print reply' })
  }

  historyTab(): PageElement {
    return this.page.locator('.moj-sub-navigation__link:has-text("History")')
  }

  viewProfileLink(): PageElement {
    return this.page.locator('a:has-text("View profile")')
  }

  viewAlertsLink(): PageElement {
    return this.page.locator('a:has-text("View alerts")')
  }

  summaryListRowKey(keyText: string): PageElement {
    return this.page.locator('.govuk-summary-list__key', { hasText: keyText })
  }

  image1Label(): PageElement {
    return this.page.locator('dt:has-text("Image 1")')
  }

  image2Label(): PageElement {
    return this.page.locator('dt:has-text("Image 2 (optional)")')
  }

  thumbnailImages(): PageElement {
    return this.page.locator('img.thumbnail-img')
  }

  additionalDetailsLabel(): PageElement {
    return this.page.locator('dt:has-text("Additional details")')
  }

  changeButton(): PageElement {
    return this.page.locator('.govuk-summary-list--header:has-text("Change")')
  }
}
