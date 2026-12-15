import { expect, test } from '../fixtures'
import {
  createdApplication,
  editedDetails,
  forwardingDepartment,
  initialDepartment,
  originalDetails,
  otherDepartment,
} from '../fixtures/applicationForwardJourney'
import {
  expectJourneyRequests,
  forwardingReason,
  stubEditAndForwardJourney,
} from '../helpers/application-forward-journey-helper'
import {
  APP_SUBMITTED_JOURNEYS,
  runApplicationSubmissionJourney,
} from '../helpers/application-submitted-journey-helper'
import { isWiremock } from '../helpers/view-applicationTestUtils'
import ApplicationDetailsPage from '../pages/applicationDetailsPage'
import ConfirmDetailsPage from '../pages/confirmDetailsPage'
import ForwardApplicationPage from '../pages/forwardApplicationPage'
import SubmitApplicationPage from '../pages/submitApplicationPage'
import ViewApplicationPage from '../pages/viewApplicationPage'

const journey = APP_SUBMITTED_JOURNEYS.find(item => item.id === 7)
if (!journey) throw new Error('Journey definition for app type 7 is missing')

test('creates, edits and forwards an application, excluding its current department', async ({
  page,
  resetAndSignIn,
  enterPrisonerDetails,
  selectGroup,
  selectApplicationType,
  selectLoggingMethod,
}, testInfo) => {
  test.skip(!isWiremock, 'Requires WireMock state transitions and request assertions')

  await runApplicationSubmissionJourney({
    page,
    resetAndSignIn,
    enterPrisonerDetails,
    selectGroup,
    selectApplicationType,
    selectLoggingMethod,
    journey,
    submittedApp: createdApplication,
  })
  await stubEditAndForwardJourney()

  const submittedPage = new SubmitApplicationPage(page)
  const viewPage = new ViewApplicationPage(page)
  const detailsPage = new ApplicationDetailsPage(page)
  const forwardPage = new ForwardApplicationPage(page)
  const viewLink = submittedPage.viewApplicationLink(createdApplication.requestedBy.username, createdApplication.id)

  await viewLink.click()
  await expect(viewPage.department()).toHaveText(initialDepartment.name)
  await expect(viewPage.applicationDetails()).toHaveText(originalDetails)
  const created = await viewPage.applicationDetailsSnapshot()

  await viewPage.changeApplicationDetails().click()
  await expect(detailsPage.textArea()).toHaveValue(originalDetails)
  await detailsPage.textArea().fill(editedDetails)
  await detailsPage.continueButton().click()
  const confirmPage = new ConfirmDetailsPage(page)
  await expect(confirmPage.summaryRowByLabel('Details')).toContainText(editedDetails)
  await confirmPage.saveButton().click()
  await expect(submittedPage.panelTitle()).toHaveText('Application updated')
  await viewLink.click()

  await expect(viewPage.department()).toHaveText(initialDepartment.name)
  await expect(viewPage.applicationDetails()).toHaveText(editedDetails)
  const beforeForwarding = await viewPage.applicationDetailsSnapshot()

  await viewPage.forwardApplication().click()
  await expect(forwardPage.departmentRadios()).toHaveCount(2)
  await expect(forwardPage.departmentOption(initialDepartment.name)).toHaveCount(0)
  await expect(forwardPage.departmentOption(forwardingDepartment.name)).toBeVisible()
  await expect(forwardPage.departmentOption(otherDepartment.name)).toBeVisible()
  await forwardPage.selectDepartment(forwardingDepartment.id)
  await forwardPage.enterForwardingReason(forwardingReason)
  await forwardPage.submit()

  await expect(viewPage.forwardingConfirmation(forwardingDepartment.name)).toBeVisible()
  await expect(viewPage.department()).toHaveText(forwardingDepartment.name)
  await expect(viewPage.applicationDetails()).toHaveText(editedDetails)
  const afterForwarding = await viewPage.applicationDetailsSnapshot()
  expect(created).toEqual({ department: initialDepartment.name, details: originalDetails })
  expect(beforeForwarding).toEqual({ department: initialDepartment.name, details: editedDetails })
  expect(afterForwarding).toEqual({ department: forwardingDepartment.name, details: editedDetails })

  await viewPage.forwardApplication().click()
  await expect(forwardPage.departmentRadios()).toHaveCount(2)
  await expect(forwardPage.departmentOption(forwardingDepartment.name)).toHaveCount(0)
  await expect(forwardPage.departmentOption(initialDepartment.name)).toBeVisible()
  await expect(forwardPage.departmentOption(otherDepartment.name)).toBeVisible()
  await expectJourneyRequests()

  await testInfo.attach('department-before-after.json', {
    body: Buffer.from(JSON.stringify({ created, beforeForwarding, afterForwarding }, null, 2)),
    contentType: 'application/json',
  })
})
