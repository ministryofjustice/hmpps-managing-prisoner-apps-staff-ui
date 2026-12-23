import { expect, Page } from '@playwright/test'
import AddAnotherPhotoPage from '../pages/addAnotherPhotoPage'
import ConfirmPhotoPage from '../pages/confirmPhotoPage'
import PhotoCapturePage from '../pages/photoCapturePage'

type PhotoFile = { name: string; mimeType: string; buffer: Buffer }

export const createPhotoImage = async (page: Page, name: string, first: boolean): Promise<PhotoFile> => {
  const base64 = await page.evaluate(isFirst => {
    const canvas = document.createElement('canvas')
    canvas.width = 120
    canvas.height = 80
    const context = canvas.getContext('2d')
    context.fillStyle = isFirst ? '#ff0000' : '#0000ff'
    context.fillRect(0, 0, 60, 40)
    context.fillStyle = isFirst ? '#0000ff' : '#ff0000'
    context.fillRect(60, 0, 60, 40)
    context.fillStyle = isFirst ? '#00ff00' : '#ffff00'
    context.fillRect(0, 40, 60, 40)
    context.fillStyle = isFirst ? '#ffff00' : '#00ff00'
    context.fillRect(60, 40, 60, 40)
    return canvas.toDataURL('image/jpeg', 1).split(',')[1]
  }, first)
  return { name, mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') }
}

export const getSubmittedImage = async (page: Page) => {
  return page.locator('#js-cropped-image-input').evaluate(async (input: HTMLInputElement) => {
    const file = input.files[0]
    if (!file) return null
    return {
      name: file.name,
      type: file.type,
      bytes: Array.from(new Uint8Array(await file.arrayBuffer())),
    }
  })
}

export const getPreviewImage = async (page: Page) => {
  return page.locator('#photo-preview').evaluate(async (element: HTMLImageElement) => {
    await element.decode()
    const canvas = document.createElement('canvas')
    canvas.width = element.naturalWidth
    canvas.height = element.naturalHeight
    const context = canvas.getContext('2d')
    context.drawImage(element, 0, 0)
    return {
      src: element.src,
      width: element.naturalWidth,
      height: element.naturalHeight,
      topLeft: Array.from(context.getImageData(10, 10, 1, 1).data),
    }
  })
}

export const uploadPhoto = async (page: Page, file: PhotoFile, photoNumber = 1) => {
  const photoCapturePage = new PhotoCapturePage(page)
  await photoCapturePage.fileInput().setInputFiles(file)
  const captureFile = await photoCapturePage.fileInput().evaluate(async (input: HTMLInputElement) => ({
    name: input.files[0].name,
    bytes: Array.from(new Uint8Array(await input.files[0].arrayBuffer())),
  }))
  expect(captureFile).toEqual({ name: file.name, bytes: Array.from(file.buffer) })
  await photoCapturePage.uploadPhotoAndSubmit(file)
  await expect(page).toHaveURL(/\/log\/confirm-photo-capture/)
  await expect(page.locator('cropper-image')).toHaveAttribute(
    'src',
    `data:${file.mimeType};base64,${file.buffer.toString('base64')}`,
  )
  await page.waitForLoadState('load')
  await page.evaluate(
    () =>
      new Promise(resolve => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve)
        })
      }),
  )
  await expect
    .poll(async () => (await getSubmittedImage(page))?.name)
    .toBe(file.name.replace(/(\.[^/.]+)?$/, `[photo${photoNumber}]$1`))
}

export const addPhoto = async (page: Page, file: PhotoFile, second: boolean) => {
  if (second) {
    const addAnother = new AddAnotherPhotoPage(page)
    await addAnother.selectYes()
    await addAnother.continueButton().click()
    await expect(page).toHaveURL(/\/log\/photo-capture/)
  }
  await uploadPhoto(page, file, second ? 2 : 1)
  const confirmed = await getSubmittedImage(page)
  await new ConfirmPhotoPage(page).saveAndContinue()
  await expect(page).toHaveURL(second ? /\/log\/additional-photo-details/ : /\/log\/add-another-photo/)
  return Buffer.from(confirmed.bytes)
}
