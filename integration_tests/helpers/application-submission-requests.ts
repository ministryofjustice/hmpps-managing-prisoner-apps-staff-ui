import { getMatchingRequests } from '../mockApis/wiremock'

const getApplicationSubmissionBodies = async (prisonerId: string): Promise<unknown[]> => {
  const { body } = await getMatchingRequests({
    method: 'POST',
    url: `/managingPrisonerApps/v1/prisoners/${prisonerId}/apps`,
  })
  const { requests }: { requests: { body: string }[] } = body
  return requests.map(request => JSON.parse(request.body))
}

export default getApplicationSubmissionBodies
