import { APPLICATION_STATUS } from '../../server/constants/applicationStatus'
import { expect, test } from '../fixtures'
import {
  closedApplication,
  closedApplicationEndpoints,
  closedApplicationPath,
  closedApplicationStatuses,
  expectNoBackendMutations,
  expectNoEditOrDecisionForm,
  getBackendMutations,
  getCsrfToken,
  setUpClosedApplication,
} from '../helpers/closed-application'
import CommentsPage from '../pages/commentsPage'
import MessagesPage from '../pages/messagesPage'
import ViewApplicationPage from '../pages/viewApplicationPage'

test.describe('Closed application forms', () => {
  test('open applications still allow edit, decision, comment and message mutations', async ({ page, signIn }) => {
    await setUpClosedApplication(signIn, APPLICATION_STATUS.NEW)
    const csrfToken = await getCsrfToken(page)
    const post = (path: string, body: Record<string, string>) =>
      page.request.post(`${closedApplicationPath}/${path}`, { form: { _csrf: csrfToken, ...body }, maxRedirects: 0 })

    await page.goto(`${closedApplicationPath}/change`)
    expect((await post('change', { details: 'Valid edit' })).status()).toBe(302)
    expect((await post('change/confirm', {})).status()).toBe(302)
    expect((await post('reply', { decision: 'APPROVED' })).status()).toBe(302)
    expect((await post('comments', { comment: 'Valid comment' })).status()).toBe(302)
    expect((await post('messages', { comment: 'Valid message' })).status()).toBe(302)

    const mutations = await getBackendMutations()
    expect(mutations).toHaveLength(4)
    expect(mutations.map(({ method }) => method).sort()).toEqual(['POST', 'POST', 'POST', 'PUT'])
    expect(mutations.map(({ url }) => url.split('/').pop()).sort()).toEqual(
      ['comments', 'messages', 'responses', closedApplication.id].sort(),
    )
  })

  for (const status of closedApplicationStatuses) {
    test(`${status}: shows the closed application view without Edit/Change or Decision/Reply controls`, async ({
      page,
      signIn,
    }) => {
      await setUpClosedApplication(signIn, status)
      await page.goto(closedApplicationPath)
      const applicationPage = new ViewApplicationPage(page)
      await expect(applicationPage.heading(closedApplication.applicationType.name)).toBeVisible()
      await expect(applicationPage.statusTag()).toContainText(status, { ignoreCase: true })
      await expect(applicationPage.applicationStatus()).toContainText(status, { ignoreCase: true })
      await expect(applicationPage.printReplyButton()).toBeVisible()
      await expect(applicationPage.applicationTab()).toHaveAttribute('aria-current', 'page')
      await expect(applicationPage.changeApplicationDetails()).toHaveCount(0)
      await expect(applicationPage.markAsClosed()).toHaveCount(0)
      await expectNoEditOrDecisionForm(page)
    })

    test(`${status}: hides Staff comments and Prisoner messages forms across tabs`, async ({ page, signIn }) => {
      await setUpClosedApplication(signIn, status)
      await page.goto(closedApplicationPath)
      const applicationPage = new ViewApplicationPage(page)
      const commentsPage = new CommentsPage(page)
      const messagesPage = new MessagesPage(page)

      await applicationPage.commentsTab().click()
      await expect(page).toHaveURL(`${closedApplicationPath}/comments`)
      await expect(commentsPage.commentsHeading()).toBeVisible()
      await expect(commentsPage.commentForm()).toHaveCount(0)
      await expect(commentsPage.commentBox()).toHaveCount(0)
      await expect(commentsPage.submitButton()).toHaveCount(0)

      await applicationPage.messagesTab().click()
      await expect(page).toHaveURL(`${closedApplicationPath}/messages`)
      await expect(messagesPage.commentsSectionHeading()).toBeVisible()
      await expect(messagesPage.commentForm()).toHaveCount(0)
      await expect(messagesPage.commentBox()).toHaveCount(0)
      await expect(messagesPage.submitButton()).toHaveCount(0)
      await expect(messagesPage.visibilityModalTrigger()).toHaveCount(0)
    })

    for (const endpoint of closedApplicationEndpoints) {
      test(`${status}: rejects direct POST to ${endpoint.name} with zero backend mutations`, async ({
        page,
        signIn,
      }) => {
        await setUpClosedApplication(signIn, status)
        const csrfToken = await getCsrfToken(page)
        const response = await page.request.post(`${closedApplicationPath}/${endpoint.path}`, {
          form: { _csrf: csrfToken, ...endpoint.body },
          maxRedirects: 0,
        })
        const { location } = response.headers()
        const permittedRedirects = [closedApplicationPath, `${closedApplicationPath}/${endpoint.path}`]

        expect.soft([403, 409, 302]).toContain(response.status())
        if (response.status() === 302) {
          expect.soft(permittedRedirects).toContain(location)
        }
        await expectNoBackendMutations()
      })
    }
  }
})
