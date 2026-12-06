"use client";

import { useMemo } from "react";
import { createApiClient, type ApiClient } from "@/lib/api/client";

/** The backend client for this device; one instance per component. */
export function useApi(): ApiClient {
  return useMemo(() => createApiClient(), []);
}
