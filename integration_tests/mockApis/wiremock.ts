import superagent, { SuperAgentRequest, Response } from 'superagent'

const defaultWiremockPort = '9091'

const getWiremockUrl = () => `http://localhost:${process.env.WIREMOCK_PORT || defaultWiremockPort}/__admin`

const stubFor = (mapping: Record<string, unknown>): SuperAgentRequest =>
  superagent.post(`${getWiremockUrl()}/mappings`).send(mapping)

const getMatchingRequests = (body: string | Record<string, unknown> | object): SuperAgentRequest =>
  superagent.post(`${getWiremockUrl()}/requests/find`).send(body)

export const getMultipartParts = (raw: Buffer, contentType: string) => {
  const boundary = contentType.match(/boundary="?([^";]+)"?/)?.[1]
  if (!boundary) throw new Error('Request did not contain a multipart boundary')
  const separator = Buffer.from(`--${boundary}`)
  const parts = []
  let start = raw.indexOf(separator) + separator.length
  while (start >= separator.length) {
    const next = raw.indexOf(separator, start)
    if (next === -1) break
    const part = raw.subarray(start, next)
    const headerEnd = part.indexOf('\r\n\r\n')
    if (headerEnd !== -1) {
      const headers = part.subarray(0, headerEnd).toString()
      const content = part.subarray(headerEnd + 4, part.length - 2)
      const name = headers.match(/name="([^"]+)"/)?.[1]
      if (name) parts.push({ name, headers, content })
    }
    start = next + separator.length
  }
  return parts
}

export const getDocumentUploadRequests = async () => {
  const { body } = await getMatchingRequests({
    method: 'POST',
    urlPattern: '/documentApi/documents/PRISONER_APPLICATION/.*',
  })
  const {
    requests,
  }: {
    requests: {
      url: string
      headers: Record<string, string>
      body: string
      bodyAsBase64?: string
    }[]
  } = body
  return requests.map(request => {
    const raw = request.bodyAsBase64 ? Buffer.from(request.bodyAsBase64, 'base64') : Buffer.from(request.body)
    return { ...request, parts: getMultipartParts(raw, request.headers['Content-Type']) }
  })
}

const resetStubs = (): Promise<Array<Response>> =>
  Promise.all([superagent.delete(`${getWiremockUrl()}/mappings`), superagent.delete(`${getWiremockUrl()}/requests`)])

export { stubFor, getMatchingRequests, resetStubs }
