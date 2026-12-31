import { expect, test } from '../fixtures'
import { getMessageRequests, messagesPath, setUpPrisonerMessages } from '../helpers/prisoner-messages'
import MessagesPage from '../pages/messagesPage'

test.describe('Prisoner message confirmation', () => {
  test('cancel closes the dialog without sending a request and preserves the entered text', async ({
    page,
    signIn,
  }) => {
    await setUpPrisonerMessages(page, signIn)
    const messages = new MessagesPage(page)
    const text = 'Please bring your paperwork to the next appointment.'
    const browserPosts: string[] = []
    page.on('request', request => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === messagesPath) {
        browserPosts.push(request.url())
      }
    })

    await messages.commentBox().fill(text)
    await messages.submitButton().click()
    await expect(messages.confirmationDialog()).toBeVisible()
    expect(await getMessageRequests('POST')).toEqual([])

    await expect(messages.cancelConfirmation()).toHaveText('No, go back')
    await messages.cancelConfirmation().click()
    await expect(messages.confirmationDialog()).toBeHidden()
    await expect(messages.commentBox()).toBeVisible()
    await expect(messages.commentBox()).toHaveValue(text)
    expect(browserPosts).toEqual([])
    expect(await getMessageRequests('POST')).toEqual([])

    await messages.submitButton().click()
    await expect(messages.confirmationDialog()).toBeVisible()
    await expect(messages.commentBox()).toHaveValue(text)
  })
})
