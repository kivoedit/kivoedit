/** An error whose message is safe to show (API routes answer with its status; the MCP server shows its message). */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
