import { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import express from "express";
import { config } from "../config/env";

export const setupMiddleware = (app: Express): void => {
  // Security middleware
  app.use(helmet());

  // CORS middleware
  app.use(cors(config.cors));

  // Body parsing middleware
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
};
