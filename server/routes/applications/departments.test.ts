import express, { Express } from 'express'
import request from 'supertest'
import { SessionData } from 'express-session'
import departmentsRouter from './departments'
import nunjucksSetup from '../../utils/nunjucksSetup'
import AuditService from '../../services/auditService'
import ManagingPrisonerAppsService from '../../services/managingPrisonerAppsService'
import DepartmentsService from '../../services/departmentsService'
import { PrisonUser } from '../../interfaces/hmppsUser'
import { user } from '../testutils/appSetup'
import config from '../../config'

describe('/log/department', () => {
  const originalFlag = config.featureFlags.logDepartmentDepartmentsApiEnabled
  const prisonUser: PrisonUser = { ...user, authSource: 'nomis', staffId: 1234, activeCaseLoadId: 'LEI' }
  const auditService = { logAuditEvent: jest.fn() } as unknown as AuditService
  let managingPrisonerAppsService: jest.Mocked<ManagingPrisonerAppsService>
  let departmentsService: jest.Mocked<DepartmentsService>
  let session: Partial<SessionData>
  let app: Express

  beforeEach(() => {
    managingPrisonerAppsService = {
      getDepartments: jest.fn().mockResolvedValue([{ id: 'legacy-business-hub', name: 'Legacy Business Hub' }]),
    } as unknown as jest.Mocked<ManagingPrisonerAppsService>
    departmentsService = {
      getActiveDepartments: jest.fn().mockResolvedValue([{ id: 'business-hub', name: 'Business Hub' }]),
    } as unknown as jest.Mocked<DepartmentsService>
    session = { applicationData: { type: { value: '3', name: 'Application' } } as SessionData['applicationData'] }

    app = express()
    nunjucksSetup(app)
    app.use(express.urlencoded({ extended: true }))
    app.use((req, res, next) => {
      req.session = session as typeof req.session
      res.locals.user = prisonUser
      next()
    })
    app.use(departmentsRouter({ auditService, managingPrisonerAppsService, departmentsService }))
  })

  afterEach(() => {
    config.featureFlags.logDepartmentDepartmentsApiEnabled = originalFlag
  })

  it('lists active departments from the Departments API when the flag is enabled', async () => {
    config.featureFlags.logDepartmentDepartmentsApiEnabled = true

    const response = await request(app).get('/log/department').expect(200)

    expect(response.text).toContain('Business Hub')
    expect(response.text).not.toContain('Legacy Business Hub')
    expect(departmentsService.getActiveDepartments).toHaveBeenCalledWith(prisonUser)
    expect(managingPrisonerAppsService.getDepartments).not.toHaveBeenCalled()
  })

  it('stores the department slug when the flag is enabled', async () => {
    config.featureFlags.logDepartmentDepartmentsApiEnabled = true

    await request(app).post('/log/department').type('form').send({ department: 'Business Hub' }).expect(302)

    expect(session.applicationData).toEqual(
      expect.objectContaining({ department: 'Business Hub', departmentId: 'business-hub' }),
    )
  })

  it('uses the existing department lookup when the flag is disabled', async () => {
    config.featureFlags.logDepartmentDepartmentsApiEnabled = false

    const response = await request(app).get('/log/department').expect(200)

    expect(response.text).toContain('Legacy Business Hub')
    expect(managingPrisonerAppsService.getDepartments).toHaveBeenCalledWith(prisonUser, '3')
    expect(departmentsService.getActiveDepartments).not.toHaveBeenCalled()
  })
})
