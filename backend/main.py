
import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai

load_dotenv()

app = FastAPI(title="SENTINEL Personal AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

class ChatRequest(BaseModel):
    message: str

@app.get("/")
def home():
    return {"status": "online", "name": "SENTINEL Personal AI"}

@app.post("/api/chat")
def chat(request: ChatRequest):
    if not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    if not os.getenv("GEMINI_API_KEY"):
        raise HTTPException(status_code=503, detail="AI API key is not configured")

    try:
        response = client.models.generate_content(
           model="gemini-3.5-flash-lite",
            contents=request.message,
            config={
                "system_instruction": (
                    "You are SENTINEL, a helpful personal AI assistant. "
                    "Help users organise their lives, manage tasks, "
                    "think through decisions and plan their schedules. "
                    "Never claim to have completed an action unless "
                    "the relevant tool has actually completed it."
                )
            }
        )
        return {"reply": response.text}

    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))