declare module "google-news-url-decoder" {
    export type DecodeResult =
        | {
              status: true;
              decoded_url: string;
          }
        | {
              status: false;
              message: string;
              decoded_url?: undefined;
          };

    export class GoogleDecoder {
        constructor(options?: Record<string, unknown>);
        decode(googleNewsUrl: string): Promise<DecodeResult>;
        decodeBatch(googleNewsUrls: string[]): Promise<DecodeResult[]>;
    }
}
