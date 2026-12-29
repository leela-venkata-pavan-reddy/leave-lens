import { defineHandler } from "nitro";

import { endSession } from "../../../utils/session";

export default defineHandler((event) => {
  endSession(event);
  return { ok: true };
});
