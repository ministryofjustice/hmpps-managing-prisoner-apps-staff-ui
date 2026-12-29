import { Page } from '@playwright/test'
import AbstractPage, { PageElement } from './abstractPage'

export default class PhotoCapturePage extends AbstractPage {
  constructor(page: Page) {
    super(page, 'Take a photo of the application')
  }

  backLink(): PageElement {
    return this.page.getByRole('link', { name: 'Back', exact: true })
  }

  instructions(): PageElement {
    return this.page.locator('#hmpps-webcam__photo-preview-container .govuk-list.govuk-list--bullet').first()
  }

  csrfToken(): PageElement {
    return this.page.locator('input[name="_csrf"]')
  }

  fileInput(): PageElement {
    return this.page.locator('#hmpps-webcam__webcam-image-input')
  }

  webcamErrorPanel(): PageElement {
    return this.page.locator('#hmpps-webcam__photo-capture-container__error')
  }

  async uploadPhotoAndSubmit(file: string | { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    await this.fileInput().setInputFiles(file)
    await this.page.locator('form').evaluate(form => (form as HTMLFormElement).submit())
  }
}
