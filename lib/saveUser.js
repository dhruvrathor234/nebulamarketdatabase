import { supabase } from "./supabase"

export async function saveUser(id,email){

await supabase
.from("users")
.insert([{ id:id, email:email, balance:500 }])

}