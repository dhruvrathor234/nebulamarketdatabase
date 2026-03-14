import { supabase } from "./supabase"

export async function closeTrade(tradeId,profit){

await supabase
.from("trades")
.update({profit:profit})
.eq("id",tradeId)

}