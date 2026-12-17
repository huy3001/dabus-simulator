import { NextResponse } from 'next/server';
import type { OAuthTokenResponse } from '@dabus-simulator/shared';

export const dynamic = 'force-dynamic';

/**
 * Cognito-style `client_credentials` mock. Credentials may arrive via the `Authorization: Basic`
 * header or the urlencoded body; the simulator accepts anything.
 */
export async function POST(): Promise<NextResponse<OAuthTokenResponse>> {
  return NextResponse.json({
    access_token: 'dabus-sim-jwt-token',
    token_type: 'Bearer',
    expires_in: 3600,
  });
}
