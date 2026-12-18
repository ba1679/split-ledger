CREATE TABLE auth.oauth_client (
  id text PRIMARY KEY,
  client_id text NOT NULL UNIQUE,
  client_secret text,
  client_discovery_id text,
  disabled boolean,
  skip_consent boolean,
  enable_end_session boolean,
  subject_type text,
  scopes text[],
  client_credentials_scopes text[],
  user_id text REFERENCES auth."user"(id) ON DELETE CASCADE,
  created_at timestamptz,
  updated_at timestamptz,
  name text,
  uri text,
  icon text,
  contacts text[],
  tos text,
  policy text,
  software_id text,
  software_version text,
  software_statement text,
  redirect_uris text[] NOT NULL,
  post_logout_redirect_uris text[],
  backchannel_logout_uri text,
  backchannel_logout_session_required boolean,
  token_endpoint_auth_method text,
  application_type text,
  jwks text,
  jwks_uri text,
  grant_types text[],
  response_types text[],
  require_pkce boolean,
  dpop_bound_access_tokens boolean,
  reference_id text,
  metadata jsonb
);
CREATE INDEX oauth_client_user_id_idx ON auth.oauth_client(user_id);
CREATE TABLE auth.oauth_resource (
  id text PRIMARY KEY,
  identifier text NOT NULL UNIQUE,
  name text NOT NULL,
  access_token_ttl integer,
  refresh_token_ttl integer,
  signing_algorithm text,
  signing_key_id text,
  allowed_scopes text[],
  custom_claims jsonb,
  dpop_bound_access_tokens_required boolean,
  disabled boolean,
  created_at timestamptz,
  updated_at timestamptz,
  policy_version integer,
  metadata jsonb
);
CREATE TABLE auth.oauth_client_resource (
  id text PRIMARY KEY,
  client_id text NOT NULL REFERENCES auth."oauth_client"(client_id) ON DELETE CASCADE,
  resource_id text NOT NULL REFERENCES auth."oauth_resource"(identifier) ON DELETE CASCADE,
  metadata jsonb,
  created_at timestamptz
);
CREATE INDEX oauth_client_resource_client_id_idx ON auth.oauth_client_resource(client_id);
CREATE INDEX oauth_client_resource_resource_id_idx ON auth.oauth_client_resource(resource_id);
CREATE TABLE auth.oauth_refresh_token (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  client_id text NOT NULL REFERENCES auth."oauth_client"(client_id) ON DELETE CASCADE,
  session_id text REFERENCES auth."session"(id) ON DELETE SET NULL,
  user_id text NOT NULL REFERENCES auth."user"(id) ON DELETE CASCADE,
  reference_id text,
  authorization_code_id text,
  resources text[],
  requested_user_info_claims text[],
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  revoked timestamptz,
  rotated_at timestamptz,
  rotation_replay_response text,
  rotation_replay_expires_at timestamptz,
  auth_time timestamptz,
  confirmation jsonb,
  scopes text[] NOT NULL
);
CREATE INDEX oauth_refresh_token_client_id_idx ON auth.oauth_refresh_token(client_id);
CREATE INDEX oauth_refresh_token_session_id_idx ON auth.oauth_refresh_token(session_id);
CREATE INDEX oauth_refresh_token_user_id_idx ON auth.oauth_refresh_token(user_id);
CREATE INDEX oauth_refresh_token_authorization_code_id_idx ON auth.oauth_refresh_token(authorization_code_id);
CREATE TABLE auth.oauth_access_token (
  id text PRIMARY KEY,
  token text NOT NULL UNIQUE,
  client_id text NOT NULL REFERENCES auth."oauth_client"(client_id) ON DELETE CASCADE,
  session_id text REFERENCES auth."session"(id) ON DELETE SET NULL,
  user_id text REFERENCES auth."user"(id) ON DELETE CASCADE,
  reference_id text,
  authorization_code_id text,
  resources text[],
  requested_user_info_claims text[],
  refresh_id text REFERENCES auth."oauth_refresh_token"(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL,
  revoked timestamptz,
  confirmation jsonb,
  scopes text[] NOT NULL
);
CREATE INDEX oauth_access_token_client_id_idx ON auth.oauth_access_token(client_id);
CREATE INDEX oauth_access_token_session_id_idx ON auth.oauth_access_token(session_id);
CREATE INDEX oauth_access_token_user_id_idx ON auth.oauth_access_token(user_id);
CREATE INDEX oauth_access_token_authorization_code_id_idx ON auth.oauth_access_token(authorization_code_id);
CREATE INDEX oauth_access_token_refresh_id_idx ON auth.oauth_access_token(refresh_id);
CREATE TABLE auth.oauth_consent (
  id text PRIMARY KEY,
  client_id text NOT NULL REFERENCES auth."oauth_client"(client_id) ON DELETE CASCADE,
  user_id text REFERENCES auth."user"(id) ON DELETE CASCADE,
  reference_id text,
  resources text[],
  requested_user_info_claims text[],
  scopes text[] NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX oauth_consent_client_id_idx ON auth.oauth_consent(client_id);
CREATE INDEX oauth_consent_user_id_idx ON auth.oauth_consent(user_id);
CREATE TABLE auth.oauth_client_assertion (
  id text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

-- Browser transaction and opaque authorization-code lineage. Only hashes of
-- browser secrets and codes are retained. No active connection before exchange.
CREATE TABLE auth.mcp_request (
  id uuid PRIMARY KEY,
  browser_hash text NOT NULL,
  user_id text REFERENCES auth."user"(id) ON DELETE CASCADE,
  client_id text NOT NULL REFERENCES auth.oauth_client(client_id) ON DELETE CASCADE,
  query text,
  scopes text[] NOT NULL,
  expires_at timestamptz NOT NULL,
  decision text CHECK (decision IN ('approve','deny')),
  code_hash text UNIQUE,
  connection_id uuid UNIQUE,
  revoked_at timestamptz,
  active_until timestamptz
);
CREATE INDEX mcp_request_user ON auth.mcp_request(user_id);
CREATE UNIQUE INDEX mcp_current_user ON auth.mcp_request(user_id)
  WHERE connection_id IS NOT NULL AND revoked_at IS NULL;
CREATE INDEX mcp_request_expiry ON auth.mcp_request(expires_at) WHERE connection_id IS NULL;
CREATE UNIQUE INDEX oauth_client_resource_pair ON auth.oauth_client_resource(client_id,resource_id);
