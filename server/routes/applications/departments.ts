import { Request, Response, Router } from 'express'

import { auditEventLoggers } from '@ministryofjustice/hmpps-prisoner-facing-services-utilities'
import { PATHS } from '../../constants/paths'
import { URLS } from '../../constants/urls'
import { EXCLUDED_LOG_METHOD_APP_TYPES } from '../../constants/excludedApplicationTypes'

import config from '../../config'

import AuditService from '../../services/auditService'
import ManagingPrisonerAppsService from '../../services/managingPrisonerAppsService'
import DepartmentsService from '../../services/departmentsService'
import { PrisonUser } from '../../interfaces/hmppsUser'

import { updateSessionData } from '../../utils/http/session'

import { isLogMethodEnabledEstablishment } from '../../constants/enabledEstablishments'

const ERROR_MESSAGE = 'Choose a department'

export default function departmentsRouter({
  auditService,
  managingPrisonerAppsService,
  departmentsService,
}: {
  auditService: AuditService
  managingPrisonerAppsService: ManagingPrisonerAppsService
  departmentsService: DepartmentsService
}): Router {
  const router = Router()
  const isDepartmentsApiEnabled = config.featureFlags.departmentsApiEnabled

  const buildDepartmentOptions = (departments: { name: string }[], selectedValue: string | null) =>
    departments.map(dept => ({
      value: dept.name,
      text: dept.name,
      checked: selectedValue === dept.name,
    }))

  router.get(URLS.LOG_DEPARTMENT, async (req: Request, res: Response) => {
    const { user } = res.locals
    const { applicationData, isLoggingForSamePrisoner } = req.session
    const { logAttempt, logSuccess, logFailure } = auditEventLoggers(
      'VIEW_LOG_APPLICATION_DEPARTMENT',
      async (what, extraDetails = {}) =>
        auditService.logAuditEvent({
          what,
          who: user.username,
          correlationId: String(req.id),
          subjectId: applicationData?.prisonerId || 'NONE',
          subjectType: applicationData?.prisonerId ? 'PRISONER_ID' : 'NOT_APPLICABLE',
          details: extraDetails,
        }),
    )

    await logAttempt()
    try {
      if (!applicationData?.type) {
        await logFailure({ failureReason: 'Application type not selected' })
        return res.redirect(URLS.LOG_APPLICATION_TYPE)
      }

      const selectedDepartment = applicationData?.department || null
      const departments = isDepartmentsApiEnabled
        ? await departmentsService.getActiveDepartments(user as PrisonUser)
        : await managingPrisonerAppsService.getDepartments(user, applicationData.type.value)

      if (!departments) {
        await logFailure({ failureReason: 'Departments not found' })
        return res.redirect(URLS.LOG_APPLICATION_TYPE)
      }

      await logSuccess()
      return res.render(PATHS.LOG_APPLICATION.SELECT_DEPARTMENT, {
        title: 'Select department',
        errorMessage: null,
        applicationType: applicationData.type.name,
        departmentOptions: buildDepartmentOptions(departments, selectedDepartment),
        isLoggingForSamePrisoner,
        prisonerName: isLoggingForSamePrisoner ? req.session.applicationData.prisonerName : null,
      })
    } catch (error) {
      await logFailure({ failureReason: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  })

  router.post(URLS.LOG_DEPARTMENT, async (req: Request, res: Response) => {
    const { user } = res.locals
    const { applicationData } = req.session
    const prisonerId = applicationData?.prisonerId || 'NONE'
    const { logAttempt, logSuccess, logFailure } = auditEventLoggers(
      'EDIT_LOG_APPLICATION_DEPARTMENT',
      async (what, extraDetails = {}) =>
        auditService.logAuditEvent({
          what,
          who: user.username,
          correlationId: String(req.id),
          subjectId: String(prisonerId),
          subjectType: prisonerId === 'NONE' ? 'NOT_APPLICABLE' : 'PRISONER_ID',
          details: { changes: [{ field: 'department' }], ...extraDetails },
        }),
    )

    await logAttempt()
    try {
      if (!applicationData?.type) {
        await logFailure({ failureReason: 'Application type not selected' })
        return res.redirect(URLS.LOG_APPLICATION_TYPE)
      }
      const selectedDepartment = req.body.department
      const departments = isDepartmentsApiEnabled
        ? await departmentsService.getActiveDepartments(user as PrisonUser)
        : await managingPrisonerAppsService.getDepartments(user, applicationData.type.value)
      const selectedDepartmentId = departments?.find(dept => dept.name === selectedDepartment)?.id

      if (!selectedDepartment) {
        await logFailure({ failureReason: 'Validation failed' })
        return res.render(PATHS.LOG_APPLICATION.SELECT_DEPARTMENT, {
          title: 'Select department',
          departmentOptions: buildDepartmentOptions(departments ?? [], null),
          errorMessage: ERROR_MESSAGE,
          applicationType: applicationData.type.name,
          errorSummary: [{ text: ERROR_MESSAGE, href: '#department' }],
        })
      }

      updateSessionData(req, { department: selectedDepartment, departmentId: selectedDepartmentId })

      const isEnabledEstablishment =
        'activeCaseLoadId' in user && isLogMethodEnabledEstablishment(user.activeCaseLoadId)
      const isAppTypeExcluded = Object.values(EXCLUDED_LOG_METHOD_APP_TYPES).includes(applicationData.type.value)

      if (!isEnabledEstablishment || !config.featureFlags.logMethodPageEnabled || isAppTypeExcluded) {
        await logSuccess()
        return res.redirect(URLS.LOG_APPLICATION_DETAILS)
      }

      if (applicationData?.loggingMethod) {
        await logSuccess()
        return res.redirect(URLS.LOG_CONFIRM_DETAILS)
      }

      await logSuccess()
      return res.redirect(URLS.LOG_METHOD)
    } catch (error) {
      await logFailure({ failureReason: error instanceof Error ? error.message : 'Unknown error' })
      throw error
    }
  })

  return router
}
