import type { NavigateFunction } from "react-router-dom";

let navigatorFn: NavigateFunction | null = null;

/** Registered by the router bridge so non-React modules can navigate. */
export function setNavigator(fn: NavigateFunction | null) {
  navigatorFn = fn;
}

export function navigateTo(to: string) {
  if (navigatorFn) {
    navigatorFn(to);
    return;
  }
  if (typeof window !== "undefined") {
    window.history.pushState({}, "", to);
  }
}

export function currentPath(): string {
  return typeof window !== "undefined" ? window.location.pathname : "/";
}
