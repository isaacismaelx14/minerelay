use reqwest::Method;
use serde::{Deserialize, Serialize};

use crate::state::AppState;

use super::auth::{api_mode_base, signed_request};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherAccountUser {
  pub id: String,
  pub email: String,
  pub name: String,
  pub username: Option<String>,
  pub display_username: Option<String>,
  pub image: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherAccountServer {
  pub id: String,
  pub slug: String,
  pub name: String,
  pub address: String,
  #[serde(default)]
  pub selected: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherAccountSession {
  pub authenticated: bool,
  pub installation_id: String,
  pub token_id: String,
  pub user: LauncherAccountUser,
  pub selected_server: LauncherAccountServer,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherAccountServersResponse {
  pub selected_server_slug: String,
  pub servers: Vec<LauncherAccountServer>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SelectServerResponse {
  selected_server: LauncherAccountServer,
}

pub async fn fetch_account_session(state: &AppState) -> Result<LauncherAccountSession, String> {
  let api_base = api_mode_base(state)?;
  let response = signed_request(
    state,
    &api_base,
    Method::GET,
    "/v1/launcher/account/session",
    None,
  )
  .await?;

  if !response.status().is_success() {
    let body = response
      .text()
      .await
      .unwrap_or_else(|_| "Failed to load launcher account session".to_string());
    return Err(body);
  }

  response
    .json::<LauncherAccountSession>()
    .await
    .map_err(|error| format!("Invalid launcher account session payload: {error}"))
}

pub async fn fetch_account_servers(
  state: &AppState,
) -> Result<LauncherAccountServersResponse, String> {
  let api_base = api_mode_base(state)?;
  let response = signed_request(
    state,
    &api_base,
    Method::GET,
    "/v1/launcher/account/servers",
    None,
  )
  .await?;

  if !response.status().is_success() {
    let body = response
      .text()
      .await
      .unwrap_or_else(|_| "Failed to load launcher account servers".to_string());
    return Err(body);
  }

  response
    .json::<LauncherAccountServersResponse>()
    .await
    .map_err(|error| format!("Invalid launcher account servers payload: {error}"))
}

pub async fn select_account_server(
  state: &AppState,
  server_slug: &str,
) -> Result<LauncherAccountServer, String> {
  let api_base = api_mode_base(state)?;
  let payload = serde_json::json!({
    "serverSlug": server_slug,
  });

  let response = signed_request(
    state,
    &api_base,
    Method::POST,
    "/v1/launcher/account/select-server",
    Some(payload),
  )
  .await?;

  if !response.status().is_success() {
    let body = response
      .text()
      .await
      .unwrap_or_else(|_| "Failed to select launcher server".to_string());
    return Err(body);
  }

  let payload = response
    .json::<SelectServerResponse>()
    .await
    .map_err(|error| format!("Invalid launcher select-server payload: {error}"))?;

  Ok(payload.selected_server)
}

pub async fn logout_account(state: &AppState) -> Result<(), String> {
  let api_base = api_mode_base(state)?;
  let response = signed_request(
    state,
    &api_base,
    Method::POST,
    "/v1/launcher/account/logout",
    Some(serde_json::json!({})),
  )
  .await?;

  if !response.status().is_success() {
    let body = response
      .text()
      .await
      .unwrap_or_else(|_| "Failed to logout launcher account session".to_string());
    return Err(body);
  }

  Ok(())
}
