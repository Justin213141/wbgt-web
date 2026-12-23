"use client"

import { useSyncExternalStore } from "react"
import {
  DEFAULT_ASSUMPTIONS,
  getAssumptions,
  subscribeToAssumptions,
  type WbgtAssumptions,
} from "@/lib/wbgt-assumptions"

const getServerSnapshot = () => DEFAULT_ASSUMPTIONS

/** The WBGT assumptions in use, kept in step with the About page (same tab and other tabs) */
export function useWbgtAssumptions(): WbgtAssumptions {
  return useSyncExternalStore(subscribeToAssumptions, getAssumptions, getServerSnapshot)
}
