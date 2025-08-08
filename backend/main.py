from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date, timezone
from supabase import create_client, Client
import os
import logging
import math
from dotenv import load_dotenv

# Configure logging
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

# Load environment variables
env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), '.env')
load_dotenv(env_path)

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Supabase client
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
supabase: Client = create_client(supabase_url, supabase_key)

# Pydantic models
class MissionCompletion(BaseModel):
    user_id: str
    mission_id: str
    completion_location_lat: float
    completion_location_lng: float
    home_zone_lat: float
    home_zone_lng: float

class UserRegistration(BaseModel):
    user_id: str
    email: str

class DailyMissionResponse(BaseModel):
    easy_mission: Optional[dict] = None
    medium_mission: Optional[dict] = None
    hard_mission: Optional[dict] = None
    assigned_date: str

# Mission difficulty ranges
DIFFICULTY_RANGES = {
    "easy": (1, 1),
    "medium": (2, 2),
    "hard": (3, 3)
}

def create_user_profile(user_id: str, email: str):
    """Create a user profile record"""
    try:
        # Check if user profile already exists
        response = supabase.table("user_profiles").select("*").eq("id", user_id).execute()
        
        if not response.data:
            # Create new user profile
            supabase.table("user_profiles").insert({
                "id": user_id,
                "email": email,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }).execute()
            logger.info(f"Created user profile for {user_id}")
        else:
            logger.info(f"User profile already exists for {user_id}")
            
    except Exception as e:
        logger.error(f"Error creating user profile: {str(e)}")
        raise e

def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between two GPS coordinates in meters using Haversine formula"""
    
    R = 6371e3  # Earth's radius in meters
    
    φ1 = math.radians(lat1)
    φ2 = math.radians(lat2)
    Δφ = math.radians(lat2 - lat1)
    Δλ = math.radians(lon2 - lon1)
    
    a = math.sin(Δφ / 2) * math.sin(Δφ / 2) + \
        math.cos(φ1) * math.cos(φ2) * math.sin(Δλ / 2) * math.sin(Δλ / 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return R * c

async def select_daily_missions() -> dict:
    """Select 3 missions (easy, medium, hard) for daily assignment"""
    logger.info("Selecting daily missions")
    missions = {}
    
    for difficulty, (min_level, max_level) in DIFFICULTY_RANGES.items():
        logger.debug(f"Selecting {difficulty} mission (difficulty {min_level}-{max_level})")
        # Get missions within the difficulty range
        response = supabase.table("missions").select("*").eq("is_active", True)\
            .gte("difficulty_level", min_level).lte("difficulty_level", max_level)\
            .execute()
        
        logger.debug(f"Found {len(response.data)} {difficulty} missions")
        
        if response.data:
            # Randomly select one mission from this difficulty level
            import random
            selected_mission = random.choice(response.data)
            missions[f"{difficulty}_mission"] = selected_mission
            logger.debug(f"Selected {difficulty} mission: {selected_mission['title']}")
        else:
            logger.warning(f"No {difficulty} missions found in database")
    
    logger.info(f"Selected {len(missions)} missions total")
    return missions

async def assign_daily_missions_to_user(user_id: str, missions: dict, assigned_date: date):
    """Assign the selected missions to a specific user"""
    logger.info(f"Assigning missions to user {user_id} for date {assigned_date}")
    
    for difficulty, mission in missions.items():
        if mission is None:
            logger.warning(f"No {difficulty} mission available to assign")
            continue
            
        # Check if this specific mission is already assigned for this date
        existing = supabase.table("daily_missions").select("*")\
            .eq("user_id", user_id).eq("mission_id", mission["id"])\
            .eq("assigned_date", assigned_date.isoformat())\
            .execute()
        
        if not existing.data:
            # Assign the mission
            logger.info(f"Assigning {difficulty} mission: {mission['title']}")
            supabase.table("daily_missions").insert({
                "user_id": user_id,
                "mission_id": mission["id"],
                "assigned_date": assigned_date.isoformat(),
                "is_completed": False
            }).execute()
        else:
            logger.info(f"{difficulty} mission already assigned: {mission['title']}")

async def update_user_streak(user_id: str, completed_date: date):
    """Update user's streak after mission completion"""
    # Get current user progress
    response = supabase.table("user_progress").select("*").eq("user_id", user_id).execute()
    
    if response.data:
        progress = response.data[0]
        current_streak = progress.get("current_streak", 0)
        best_streak = progress.get("best_streak", 0)
        last_mission_date = progress.get("last_mission_date")
        
        # Check if this is a consecutive day
        if last_mission_date:
            last_date = datetime.strptime(last_mission_date, "%Y-%m-%d").date()
            days_diff = (completed_date - last_date).days
            
            if days_diff == 1:  # Consecutive day
                new_streak = current_streak + 1
            elif days_diff == 0:  # Same day (already completed)
                new_streak = current_streak
            else:  # Missed a day, reset streak
                new_streak = 1
        else:
            # First mission ever
            new_streak = 1
        
        # Update best streak if current is higher
        new_best_streak = max(best_streak, new_streak)
        
        # Update user progress
        supabase.table("user_progress").upsert({
            "user_id": user_id,
            "current_streak": new_streak,
            "best_streak": new_best_streak,
            "total_missions_completed": progress.get("total_missions_completed", 0) + 1,
            "last_mission_date": completed_date.isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }).execute()
        
        return new_streak, new_best_streak
    else:
        # Create new user progress
        supabase.table("user_progress").insert({
            "user_id": user_id,
            "current_streak": 1,
            "best_streak": 1,
            "total_missions_completed": 1,
            "last_mission_date": completed_date.isoformat()
        }).execute()
        return 1, 1

@app.get("/")
async def root():
    logger.info("Root endpoint accessed")
    return {"message": "Outventure API is running!"}

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    logger.info("Health check endpoint accessed")
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

@app.get("/missions/daily/{user_id}")
async def get_daily_missions(user_id: str):
    """Get today's missions for a user"""
    try:
        logger.info(f"Getting daily missions for user {user_id}")
        
        # Check if user profile exists
        profile_response = supabase.table("user_profiles").select("*").eq("id", user_id).execute()
        if not profile_response.data:
            raise HTTPException(status_code=404, detail="User profile not found. Please register first.")
        
        today = date.today()
        
        # Check if missions are already assigned for today
        logger.debug(f"Checking for existing missions on {today.isoformat()}")
        response = supabase.table("daily_missions").select("*, missions(*)").eq("user_id", user_id)\
            .eq("assigned_date", today.isoformat()).execute()
        
        logger.debug(f"Database response: {response.data}")
        
        if response.data:
            # Missions already assigned, return them
            missions = {"easy_mission": None, "medium_mission": None, "hard_mission": None}
            logger.info(f"Found {len(response.data)} existing mission assignments for user {user_id}")
            
            for assignment in response.data:
                mission = assignment["missions"]
                # Add completion status to the mission data
                mission_with_status = {
                    **mission,
                    "is_completed": assignment.get("is_completed", False),
                    "completed_at": assignment.get("completed_at")
                }
                
                logger.debug(f"Processing mission: {mission['title']} (difficulty: {mission['difficulty_level']})")
                
                if mission["difficulty_level"] == 1:
                    missions["easy_mission"] = mission_with_status
                elif mission["difficulty_level"] == 2:
                    missions["medium_mission"] = mission_with_status
                elif mission["difficulty_level"] == 3:
                    missions["hard_mission"] = mission_with_status
            
            logger.info(f"Returning missions - Easy: {missions['easy_mission'] is not None}, Medium: {missions['medium_mission'] is not None}, Hard: {missions['hard_mission'] is not None}")
            
            return DailyMissionResponse(
                easy_mission=missions["easy_mission"],
                medium_mission=missions["medium_mission"],
                hard_mission=missions["hard_mission"],
                assigned_date=today.isoformat()
            )
        else:
            # Assign new missions for today
            daily_missions = await select_daily_missions()
            await assign_daily_missions_to_user(user_id, daily_missions, today)
            
            return DailyMissionResponse(
                easy_mission=daily_missions["easy_mission"],
                medium_mission=daily_missions["medium_mission"],
                hard_mission=daily_missions["hard_mission"],
                assigned_date=today.isoformat()
            )
    except Exception as e:
        logger.error(f"Error in get_daily_missions: {str(e)}")
        logger.exception("Full traceback:")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.post("/users/register")
async def register_user(user_registration: UserRegistration):
    """Register a new user with an email address"""
    try:
        create_user_profile(user_registration.user_id, user_registration.email)
        return {"message": "User registered successfully"}
    except Exception as e:
        logger.error(f"Error registering user {user_registration.user_id}: {str(e)}")
        logger.exception("Full traceback:")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.post("/users/{user_id}/update-email")
async def update_user_email(user_id: str, email: str):
    """Update user profile with email address"""
    try:
        supabase.table("user_profiles").update({
            "email": email,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }).eq("id", user_id).execute()
        return {"message": "Email updated successfully"}
    except Exception as e:
        logger.error(f"Error updating email for user {user_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.post("/missions/complete")
async def complete_mission(completion: MissionCompletion):
    """Complete a mission with location verification"""
    try:
        today = date.today()
        logger.info(f"Completing mission for user {completion.user_id}, mission {completion.mission_id}")
        
        # Verify the mission is assigned to the user for today
        response = supabase.table("daily_missions").select("*, missions(*)").eq("user_id", completion.user_id)\
            .eq("mission_id", completion.mission_id).eq("assigned_date", today.isoformat()).execute()
        
        if not response.data:
            raise HTTPException(status_code=404, detail="Mission not found or not assigned for today")
        
        assignment = response.data[0]
        if assignment["is_completed"]:
            raise HTTPException(status_code=400, detail="Mission already completed today")
        
        # Calculate distance from home using provided home zone coordinates
        distance = calculate_distance(
            completion.completion_location_lat,
            completion.completion_location_lng,
            completion.home_zone_lat,
            completion.home_zone_lng
        )
        
        # Verify user is at least 10 meters from home
        if distance < 10:
            raise HTTPException(
                status_code=400, 
                detail=f"Too close to home zone. You need to be at least 10 meters away. Current distance: {distance:.1f}m"
            )
        
        # Mark mission as completed
        logger.info(f"Marking mission as completed in daily_missions table")
        supabase.table("daily_missions").update({
            "is_completed": True,
            "completed_at": datetime.now(timezone.utc).isoformat()
        }).eq("user_id", completion.user_id).eq("mission_id", completion.mission_id)\
        .eq("assigned_date", today.isoformat()).execute()
        
        # Record mission completion
        logger.info(f"Recording mission completion in mission_completions table")
        supabase.table("mission_completions").insert({
            "user_id": completion.user_id,
            "mission_id": completion.mission_id,
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }).execute()
        
        # Update user streak
        logger.info(f"Updating user streak")
        current_streak, best_streak = await update_user_streak(completion.user_id, today)
        
        logger.info(f"Mission completed successfully. Streak: {current_streak}, Best: {best_streak}")
        
        return {
            "message": "Mission completed successfully!",
            "distance_from_home": f"{distance:.1f}m",
            "current_streak": current_streak,
            "best_streak": best_streak
        }
    except Exception as e:
        logger.error(f"Error completing mission: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@app.get("/users/{user_id}/progress")
async def get_user_progress(user_id: str):
    """Get user's progress and streak information"""
    response = supabase.table("user_progress").select("*").eq("user_id", user_id).execute()
    
    if response.data:
        return response.data[0]
    else:
        return {
            "user_id": user_id,
            "current_streak": 0,
            "best_streak": 0,
            "total_missions_completed": 0,
            "last_mission_date": None
        }

@app.post("/missions/assign-daily")
async def assign_daily_missions_to_all_users(background_tasks: BackgroundTasks):
    """Assign daily missions to all users (called by scheduler at midnight)"""
    background_tasks.add_task(assign_missions_to_all_users)
    return {"message": "Daily mission assignment queued"}

async def assign_missions_to_all_users():
    """Background task to assign missions to all users"""
    today = date.today()
    
    # Get all users
    response = supabase.table("user_profiles").select("id").execute()
    
    # Select daily missions
    daily_missions = await select_daily_missions()
    
    for user in response.data:
        await assign_daily_missions_to_user(user["id"], daily_missions, today)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000,)
