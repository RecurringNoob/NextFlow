export type ExecutionValue =
  | string
  | number
  | boolean
  | null
  | Record<string, unknown>
  | ExecutionValue[];