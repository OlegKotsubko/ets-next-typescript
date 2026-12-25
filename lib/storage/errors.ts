// A storage setting that is wrong or missing (not a failure of the bucket
// itself). Its message names only variables, never values, so the upload
// routes may show it to the operator as it is.
export class StorageConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StorageConfigError'
  }
}
