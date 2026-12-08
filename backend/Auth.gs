function getUserResource_() {
  return getWorkspaceResource_();
}

function bootstrapSession_() {
  var resource = getUserResource_();
  getSheet_();
  ensureProductsSheet_();
  return {
    authenticated: true,
    workspaceDigest: resource.workspaceDigest,
    spreadsheetId: resource.spreadsheetId,
    spreadsheetUrl: resource.spreadsheetUrl
  };
}
