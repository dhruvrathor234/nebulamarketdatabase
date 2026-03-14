import { supabase } from "./supabase"

export async function openTrade(userId,asset,type,lot){

await supabase
.from("trades")
.insert([
{
user_id:userId,
asset:asset,
type:type,
lot:lot,
profit:0
}
])

}