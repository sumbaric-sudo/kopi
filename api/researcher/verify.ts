import { handleResearcherVerify, type NodeApiRequest, type NodeApiResponse } from '../../src/server/apiHandlers';

export default async function handler(req: NodeApiRequest, res: NodeApiResponse) {
  await handleResearcherVerify(req, res);
}
