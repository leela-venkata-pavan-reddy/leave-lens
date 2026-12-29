import { defineHandler } from "nitro";
import { setResponseStatus } from "nitro/h3";

import { currentUser } from "../../../utils/session";

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  return user;
});
