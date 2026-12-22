/** The request's JSON, or undefined when the body is missing or malformed. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export const INVALID_JSON = { error: "Request body is not valid JSON" };
