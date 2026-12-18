import { Router } from 'express'

import type { Services } from '../services'

import applicationsRoutes from './applications'
import staticPagesRoutes from './static-pages/staticPagesRoutes'

export default function routes({
  auditService,
  managingPrisonerAppsService,
  documentManagementService,
  prisonService,
  locationsInsidePrisonService,
  personalRelationshipsService,
  osPlacesAddressService,
  departmentsService,
}: Services): Router {
  const router = Router()

  router.use(
    '/',
    applicationsRoutes({
      auditService,
      managingPrisonerAppsService,
      documentManagementService,
      prisonService,
      locationsInsidePrisonService,
      personalRelationshipsService,
      osPlacesAddressService,
      departmentsService,
    }),
  )
  router.use('/', staticPagesRoutes(auditService))

  return router
}
