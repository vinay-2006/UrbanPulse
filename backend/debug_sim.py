import asyncio
import traceback
from main import simulation_loop, sim, engine

async def main():
    try:
        await simulation_loop()
    except Exception as e:
        traceback.print_exc()

asyncio.run(main())
