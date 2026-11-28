import {paginationSchema} from "@sinc/validation";

export function parsePaginationParams(params:URLSearchParams){
 return paginationSchema.safeParse({
  page:params.get("page")??undefined,
  limit:params.get("limit")??undefined,
  search:params.get("search")??undefined
 });
}
