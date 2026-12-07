declare module 'mammoth/mammoth.browser.min.js' {
  interface Result {
    value: string;
    messages: Array<{ type: string; message: string }>;
  }
  const mammoth: {
    extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<Result>;
    convertToHtml: (input: { arrayBuffer: ArrayBuffer }) => Promise<Result>;
  };
  export default mammoth;
}
