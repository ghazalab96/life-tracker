const MESSAGES: Record<string, string> = {
  not_found: 'We could not find this page.',
  no_permission: 'You can only look at this tracker.',
}

/** The text for an error code. Ask `toLogin` first: it handles the log-in codes. */
export function errorMessage(error: string): string {
  return MESSAGES[error] ?? 'Something went wrong. Please try again later.'
}
