import type {
  CitiesResponse,
  Overview,
  QualityHistoryResponse,
  QualityLogsResponse,
  TrendsResponse,
} from "./types";

const API_URL =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8080";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function getJson<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      next: { revalidate: 300 },
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new ApiError("Could not reach the weather API", 0);
  }
  if (!res.ok) {
    throw new ApiError(`Weather API responded with ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}

export const getOverview = () => getJson<Overview>("/api/v1/overview");
export const getCities = () => getJson<CitiesResponse>("/api/v1/cities/current");
export const getTrends = (days = 120) =>
  getJson<TrendsResponse>(`/api/v1/trends?days=${days}`);
export const getQualityHistory = (limit = 60) =>
  getJson<QualityHistoryResponse>(`/api/v1/quality/history?limit=${limit}`);
export const getQualityLogs = (limit = 200) =>
  getJson<QualityLogsResponse>(`/api/v1/quality/logs?limit=${limit}`);
