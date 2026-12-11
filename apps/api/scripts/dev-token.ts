import { getDevToken } from './getDevToken';

// Dev helper: prints an ID token for the test account, for use with curl.
process.stdout.write(`${await getDevToken()}\n`);
