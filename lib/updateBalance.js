import { supabase } from "./supabase"

export async function updateBalance(userId,newBalance){

await supabase
.from("users")
.update({balance:newBalance})
.eq("id",userId)

}