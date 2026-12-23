import { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import auth from '../mockApis/auth'
import documentManagement from '../mockApis/documentManagement'
import managingPrisonerAppsApi from '../mockApis/managingPrisonerApps'
import prisonApi from '../mockApis/prison'
import { getDocumentUploadRequests, resetStubs } from '../mockApis/wiremock'
import AddAnotherPhotoPage from '../pages/addAnotherPhotoPage'
import AdditionalPhotoDetailsPage from '../pages/additionalPhotoDetails'
import ConfirmDetailsPhotoPage from '../pages/confirmDetailsPhotoPage'
import ConfirmPhotoPage from '../pages/confirmPhotoPage'
import PhotoCapturePage from '../pages/photoCapturePage'
import ViewApplicationPage from '../pages/viewApplicationPage'
import getApplicationSubmissionBodies from '../helpers/application-submission-requests'
import { applicationWithPhotos } from '../helpers/view-applicationTestUtils'

const targetBaseUrl = process.env.PW_BASE_URL || process.env.DPS_PRISONER_URL || 'http://localhost:3007'
const isWiremock = process.env.PW_ENV === 'mock' || targetBaseUrl.includes('localhost')
const prisonerId = 'A1234AA'
const details = 'Photo details: '.padEnd(1000, 'x')
const documents = [
  { documentUuid: 'photo-document-1', filename: 'first[photo1].jpg' },
  { documentUuid: 'photo-document-2', filename: 'second[photo2].jpg' },
]

const image = async (page: Page, name: string, first: boolean) => {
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

const submittedImage = async (page: Page) => {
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

const previewImage = async (page: Page) => {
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

const uploadPhoto = async (page: Page, file: Awaited<ReturnType<typeof image>>) => {
  await new PhotoCapturePage(page).fileInput().setInputFiles(file)
  const captureFile = await new PhotoCapturePage(page).fileInput().evaluate(async (input: HTMLInputElement) => ({
    name: input.files[0].name,
    bytes: Array.from(new Uint8Array(await input.files[0].arrayBuffer())),
  }))
  expect(captureFile).toEqual({ name: file.name, bytes: Array.from(file.buffer) })
  await new PhotoCapturePage(page).uploadPhotoAndSubmit(file)
  await expect(page).toHaveURL(/\/log\/confirm-photo-capture/)
  await expect(page.locator('cropper-image')).toHaveAttribute(
    'src',
    `data:image/jpeg;base64,${file.buffer.toString('base64')}`,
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
    .poll(async () => (await submittedImage(page))?.name)
    .toBe(file.name.replace('.jpg', `[photo${file.name === 'first.jpg' ? 1 : 2}].jpg`))
}

const addPhoto = async (page: Page, file: Awaited<ReturnType<typeof image>>, second: boolean) => {
  if (second) {
    const addAnother = new AddAnotherPhotoPage(page)
    await addAnother.selectYes()
    await addAnother.continueButton().click()
    await expect(page).toHaveURL(/\/log\/photo-capture/)
  }
  await uploadPhoto(page, file)
  const confirmed = await submittedImage(page)
  await new ConfirmPhotoPage(page).saveAndContinue()
  await expect(page).toHaveURL(second ? /\/log\/additional-photo-details/ : /\/log\/add-another-photo/)
  return Buffer.from(confirmed.bytes)
}

test.describe('Photo application submission', () => {
  test.beforeEach(
    async ({
      page,
      signIn,
      enterPrisonerDetails,
      selectGroup,
      selectApplicationType,
      selectDepartment,
      selectLoggingMethod,
    }) => {
      test.skip(!isWiremock, 'Requires WireMock multipart request assertions')
      await resetStubs()
      await auth.stubSignIn()
      await prisonApi.stubGetCaseLoads()
      await prisonApi.stubGetPrisonerByPrisonerNumber(prisonerId)
      await managingPrisonerAppsApi.stubGetGroupsAndTypes()
      await managingPrisonerAppsApi.stubGetDepartments({ appType: 7 })
      await signIn()
      await page.goto('/log/prisoner-details')
      await enterPrisonerDetails()
      await selectGroup('Pin Phone Contact Apps')
      await selectApplicationType('Make a general PIN phone enquiry')
      await selectDepartment('Business Hub')
      await selectLoggingMethod('webcam')
      await expect(page).toHaveURL(/\/log\/photo-capture/)
    },
  )

  for (const count of [1, 2]) {
    test(`submits ${count} exact image file(s) and 1000 characters of details`, async ({ page }) => {
      const app = {
        ...applicationWithPhotos,
        requestedBy: { ...applicationWithPhotos.requestedBy, username: prisonerId },
        requests: [{ ...applicationWithPhotos.requests[0], details }],
        files: applicationWithPhotos.files.slice(0, count).map((file, index) => ({
          ...file,
          ...documents[index],
          fileName: documents[index].filename,
        })),
      }
      await managingPrisonerAppsApi.stubSubmitPrisonerApp({ app })
      await managingPrisonerAppsApi.stubGetPrisonerApp({ app })
      await Promise.all(
        documents
          .slice(0, count)
          .flatMap(document => [
            documentManagement.stubUploadDocument(document),
            documentManagement.stubGetDocument(document),
          ]),
      )

      const files = [await image(page, 'first.jpg', true), await image(page, 'second.jpg', false)]
      const submittedFiles = [await addPhoto(page, files[0], false)]
      if (count === 2) {
        submittedFiles.push(await addPhoto(page, files[1], true))
      } else {
        const addAnother = new AddAnotherPhotoPage(page)
        await addAnother.selectNo()
        await addAnother.continueButton().click()
      }
      await expect(page).toHaveURL(/\/log\/additional-photo-details/)
      const additionalDetails = new AdditionalPhotoDetailsPage(page)
      await additionalDetails.textArea().fill(details)
      await expect(additionalDetails.textArea()).toHaveValue(details)
      await additionalDetails.continueButton().click()
      await expect(page).toHaveURL(/\/log\/confirm/)
      await expect(new ConfirmDetailsPhotoPage(page).rowByLabel('Additional details')).toContainText(details)

      await new ConfirmDetailsPhotoPage(page).submitApplicationButton().click()
      await expect(page).toHaveURL(new RegExp(`/log/submit/${prisonerId}/${app.id}`))
      const submissions = await getApplicationSubmissionBodies(prisonerId)
      expect(submissions).toHaveLength(1)
      expect(submissions[0]).toMatchObject({
        requests: [{ details }],
        fileRequestDtos: documents.slice(0, count).map(document => ({
          documentId: document.documentUuid,
          fileName: document.filename,
          fileType: 'image/jpeg',
        })),
      })

      const uploads = await getDocumentUploadRequests()
      expect(uploads).toHaveLength(count)
      for (const [index, document] of documents.slice(0, count).entries()) {
        const upload = uploads.find(request =>
          request.parts.some(part => part.name === 'file' && part.headers.includes(`filename="${document.filename}"`)),
        )
        expect(upload).toBeDefined()
        expect(upload.url).toMatch(/^\/documentApi\/documents\/PRISONER_APPLICATION\/[\w-]+$/)
        expect(upload.headers['Service-Name']).toBe('hmpps-managing-prisoner-apps')
        expect(upload.headers['Active-Case-Load-Id']).toBe('HMI')
        expect(upload.headers.Username).toBeTruthy()
        expect(upload.parts.find(part => part.name === 'file').content).toEqual(submittedFiles[index])
        expect(upload.parts.find(part => part.name === 'metadata').content.toString()).toBe('{"establishment":"HMI"}')
        expect(upload.parts.find(part => part.name === 'contentType').content.toString()).toBe('image/jpeg')
      }

      await page.goto(`/applications/${prisonerId}/${app.id}`)
      const view = new ViewApplicationPage(page)
      await expect(view.image1Label()).toBeVisible()
      await expect(view.image2Label()).toBeVisible()
      await expect(view.thumbnailImages()).toHaveCount(count)
      await expect(view.thumbnailImages().first()).toHaveAttribute('alt', 'Photo 1')
      if (count === 2) {
        await expect(view.thumbnailImages().nth(1)).toHaveAttribute('alt', 'Photo 2')
      } else {
        await expect(view.image2Label().locator('..')).toContainText('Not taken')
      }
      await expect(view.additionalDetailsLabel()).toBeVisible()
      await expect(view.additionalDetailsLabel().locator('..')).toContainText(details)
    })
  }

  test('rotates the preview and submits the transformed bytes', async ({ page }) => {
    const file = await image(page, 'first.jpg', true)
    await uploadPhoto(page, file)
    const confirm = new ConfirmPhotoPage(page)
    const original = await previewImage(page)
    expect(original.width).toBeGreaterThan(original.height)
    await confirm.rotateButton().click()
    await expect.poll(async () => (await previewImage(page)).src).not.toBe(original.src)
    const rotated = await previewImage(page)
    expect(rotated.height).toBeGreaterThan(rotated.width)
    expect(Math.max(rotated.width, rotated.height)).toBeGreaterThanOrEqual(1399)
    expect(Math.max(rotated.width, rotated.height)).toBeLessThanOrEqual(1400)
    expect(rotated.topLeft[1]).toBeGreaterThan(rotated.topLeft[0])
    const transformed = await submittedImage(page)
    expect(transformed.name).toBe('first[photo1].jpg')
    expect(transformed.type).toBe('image/jpeg')
    expect(transformed.bytes).not.toEqual(Array.from(file.buffer))
    expect(Buffer.from(transformed.bytes)).toEqual(Buffer.from(rotated.src.split(',')[1], 'base64'))
    await confirm.saveAndContinue()
    await expect(page).toHaveURL(/\/log\/add-another-photo/)

    await new AddAnotherPhotoPage(page).selectNo()
    await new AddAnotherPhotoPage(page).continueButton().click()
    await new AdditionalPhotoDetailsPage(page).continueButton().click()
    await expect(page).toHaveURL(/\/log\/confirm/)
    const photo = await page.locator('img[alt="Image 1"]').getAttribute('src')
    expect(Buffer.from(photo.split(',')[1], 'base64')).toEqual(Buffer.from(transformed.bytes))
  })

  test('crops the preview and submits the transformed bytes', async ({ page }) => {
    const file = await image(page, 'first.jpg', true)
    await uploadPhoto(page, file)
    const confirm = new ConfirmPhotoPage(page)
    const original = await previewImage(page)
    const handle = page.locator('cropper-handle[action="se-resize"]')
    const box = await handle.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 - 65, box.y + box.height / 2 - 10, { steps: 8 })
    await page.mouse.up()
    await expect.poll(async () => (await previewImage(page)).src).not.toBe(original.src)
    const cropped = await previewImage(page)
    expect(Math.max(cropped.width, cropped.height)).toBeGreaterThanOrEqual(1399)
    expect(Math.max(cropped.width, cropped.height)).toBeLessThanOrEqual(1400)
    expect(cropped.height).not.toBe(original.height)
    expect(cropped.width / cropped.height).not.toBeCloseTo(original.width / original.height, 1)
    const transformed = await submittedImage(page)
    expect(transformed.bytes).not.toEqual(Array.from(file.buffer))
    expect(Buffer.from(transformed.bytes)).toEqual(Buffer.from(cropped.src.split(',')[1], 'base64'))
    await confirm.previewButton().click()
    await expect(confirm.photoPreview()).toBeVisible()
    await expect(confirm.photoPreview()).toHaveAttribute('src', cropped.src)
    await confirm.saveAndContinue()
    await expect(page).toHaveURL(/\/log\/add-another-photo/)
    await new AddAnotherPhotoPage(page).selectNo()
    await new AddAnotherPhotoPage(page).continueButton().click()
    await new AdditionalPhotoDetailsPage(page).continueButton().click()
    await expect(page).toHaveURL(/\/log\/confirm/)
    const photo = await page.locator('img[alt="Image 1"]').getAttribute('src')
    expect(Buffer.from(photo.split(',')[1], 'base64')).toEqual(Buffer.from(transformed.bytes))
  })
})
