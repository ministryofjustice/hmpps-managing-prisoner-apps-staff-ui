import { App, ViewAppListApp } from '../../server/@types/managingAppsApi'
import { appSearchResponse } from '../../server/testData'
import { detailForListApp } from './applicationFilters'

export const newStatusListApplication: ViewAppListApp = {
  ...appSearchResponse.apps[1],
  status: 'NEW',
  requestedBy: 'A1234AA',
}

export const newStatusApplication: App = detailForListApp(newStatusListApplication)
