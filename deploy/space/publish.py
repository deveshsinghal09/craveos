"""Publish a new public Space only. Never replace an existing project."""
import subprocess
import sys
from pathlib import Path
from huggingface_hub import HfApi

api = HfApi()
repo = "dev09ai/craveos"
identity = api.whoami()
if identity["name"] != repo.split("/")[0] or identity["auth"]["accessToken"]["role"] == "read":
    sys.exit("Sign in to the intended account with Space write access via hf auth login")
if api.repo_exists(repo, repo_type="space"):
    sys.exit("Space exists. Review its contents before updating it.")
folder = subprocess.check_output([sys.executable, str(Path(__file__).with_name("stage.py"))],text=True).strip()
api.create_repo(repo, repo_type="space", space_sdk="docker", private=False)
api.upload_folder(repo_id=repo, repo_type="space", folder_path=folder,
                  commit_message="Deploy CraveOS web, API and MCP demo")
print(api.space_info(repo).host)
