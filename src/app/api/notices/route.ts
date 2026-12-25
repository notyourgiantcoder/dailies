import { freshJson, route } from "@/server/http";
import { listNotices } from "@/server/notices";

export const GET = route(async () => freshJson(await listNotices()));
