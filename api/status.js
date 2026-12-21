export default function handler(req,res){
 if(req.method!=="GET")return res.status(405).json({error:"GET only"});
 res.setHeader("Cache-Control","no-store, max-age=0");
 return res.status(200).json({providers:{
  groq:Boolean(process.env.GROQ_API_KEY),openai:Boolean(process.env.OPENAI_API_KEY),
  nvidia:Boolean(process.env.NVIDIA_API_KEY),
  cloudflare:Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim()&&process.env.CLOUDFLARE_ACCOUNT_ID?.trim()),
  openrouter:Boolean(process.env.OPENROUTER_API_KEY),gemini:Boolean(process.env.GEMINI_API_KEY),
  anthropic:Boolean(process.env.ANTHROPIC_API_KEY)
 },services:{research:Boolean(process.env.TAVILY_API_KEY?.trim())}});
}
