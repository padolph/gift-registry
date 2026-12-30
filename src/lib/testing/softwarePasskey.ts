import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto';

const FLAGS = { present: 0x01, verified: 0x04, credential: 0x40 };

interface Site {
  origin: string;
  rpId: string;
}

/** A pretend phone that creates one passkey and signs with it, for tests only. */
export class SoftwarePasskey {
  readonly id = randomBytes(16);
  private readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });

  constructor(private readonly site: Site) {}

  /** Answers a request to create a passkey. */
  register(challenge: string, { verified = true } = {}) {
    const { x, y } = this.keys.publicKey.export({ format: 'jwk' });
    const publicKey = Buffer.concat([
      Buffer.from('a5010203262001215820', 'hex'),
      Buffer.from(x ?? '', 'base64url'),
      Buffer.from('225820', 'hex'),
      Buffer.from(y ?? '', 'base64url'),
    ]);
    const authData = Buffer.concat([
      this.authData(FLAGS.credential | (verified ? FLAGS.verified : 0)),
      Buffer.alloc(16),
      Buffer.from([0, this.id.length]),
      this.id,
      publicKey,
    ]);
    const attestation = Buffer.concat([
      Buffer.from('a363666d74646e6f6e656761747453746d74a068617574684461746158', 'hex'),
      Buffer.from([authData.length]),
      authData,
    ]);
    return this.credential({
      clientDataJSON: this.clientData('webauthn.create', challenge).toString('base64url'),
      attestationObject: attestation.toString('base64url'),
      transports: ['internal'],
    });
  }

  /** Answers a request to sign in. */
  signIn(challenge: string, { verified = true, origin = this.site.origin } = {}) {
    const clientData = this.clientData('webauthn.get', challenge, origin);
    const authData = this.authData(verified ? FLAGS.verified : 0);
    const signature = createSign('sha256')
      .update(Buffer.concat([authData, createHash('sha256').update(clientData).digest()]))
      .sign(this.keys.privateKey);
    return this.credential({
      clientDataJSON: clientData.toString('base64url'),
      authenticatorData: authData.toString('base64url'),
      signature: signature.toString('base64url'),
    });
  }

  private credential(response: object) {
    const id = this.id.toString('base64url');
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response };
  }

  private clientData(type: string, challenge: string, origin = this.site.origin) {
    return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  }

  private authData(flags: number) {
    return Buffer.concat([
      createHash('sha256').update(this.site.rpId).digest(),
      Buffer.from([FLAGS.present | flags]),
      Buffer.alloc(4),
    ]);
  }
}
