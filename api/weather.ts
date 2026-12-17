import { handleWeather, type NodeApiRequest, type NodeApiResponse } from '../src/server/apiHandlers';

export default async function handler(req: NodeApiRequest, res: NodeApiResponse) {
  await handleWeather(req, res);
}
