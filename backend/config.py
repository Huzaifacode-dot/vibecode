import os
from datetime import timedelta

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'your_secret_key_here_for_jwt')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Course catalog moved from routes
    COURSE_CATALOG = {
        "python": "Python for Data Science Bootcamp",
        "machine learning": "Intro to Machine Learning with Scikit-Learn",
        "sql": "SQL Database Masterclass",
        "docker": "Docker & Kubernetes Basics",
        "react": "React.js Frontend Development",
        "aws": "AWS Certified Cloud Practitioner",
        "java": "Java Programming Fundamentals"
    }

class DevelopmentConfig(Config):
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL_DEV', 'sqlite:///campusconnect.db')

class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'

class ProductionConfig(Config):
    DEBUG = False
    # Use postgresql:// instead of postgres:// if needed for SQLAlchemy compatibility
    uri = os.environ.get('DATABASE_URL')
    if uri and uri.startswith('postgres://'):
        uri = uri.replace('postgres://', 'postgresql://', 1)
    SQLALCHEMY_DATABASE_URI = uri or 'sqlite:///campusconnect.db'
    
    if SQLALCHEMY_DATABASE_URI.startswith('postgresql'):
        SQLALCHEMY_ENGINE_OPTIONS = {
            'pool_size': 10,
            'max_overflow': 20,
            'pool_pre_ping': True,
            'pool_recycle': 3600
        }

config_by_name = {
    'dev': DevelopmentConfig,
    'test': TestingConfig,
    'prod': ProductionConfig
}
