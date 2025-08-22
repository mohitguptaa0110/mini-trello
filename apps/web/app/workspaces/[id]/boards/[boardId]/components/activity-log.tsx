"use client";

import { useState, useEffect } from "react";
import { ActivityEvent } from "@/hooks/use-sse";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/design-system/components/ui/card";
import { Badge } from "@workspace/design-system/components/ui/badge";

interface ActivityLogProps {
  activities: ActivityEvent[];
  maxHeight?: string;
  isLoadingHistorical?: boolean;
  updateTrigger?: number; // Force re-render prop
}

export function ActivityLog({
  activities,
  maxHeight = "300px",
  isLoadingHistorical = false,
  updateTrigger = 0,
}: ActivityLogProps) {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case "board_created":
      case "board_updated":
        return "🏪";
      case "list_created":
      case "list_updated":
      case "list_deleted":
        return "📝";
      case "card_created":
      case "card_updated":
      case "card_moved":
      case "card_deleted":
        return "🃏";
      default:
        return "📋";
    }
  };

  const getActivityColor = (type: string) => {
    if (type.includes("created")) return "bg-green-100 text-green-800";
    if (type.includes("updated") || type.includes("moved"))
      return "bg-blue-100 text-blue-800";
    if (type.includes("deleted")) return "bg-red-100 text-red-800";
    return "bg-gray-100 text-gray-800";
  };

  const formatActivityMessage = (activity: ActivityEvent) => {
    const { type, data } = activity;

    switch (type) {
      case "board_created":
        return `Board "${data.title}" was created`;
      case "board_updated":
        return `Board "${data.title}" was updated`;
      case "list_created":
        return `List "${data.listTitle}" was created`;
      case "list_updated":
        return `List "${data.oldTitle}" was renamed to "${data.newTitle}"`;
      case "list_deleted":
        return `List "${data.listTitle}" was deleted (${data.cardCount} cards)`;
      case "card_created":
        return `Card "${data.cardTitle}" was created in "${data.listTitle}"`;
      case "card_updated":
        return `Card "${data.cardTitle}" was updated`;
      case "card_moved":
        return `Card "${data.cardTitle}" was moved from "${data.fromListTitle}" to "${data.toListTitle}"`;
      case "card_deleted":
        return `Card "${data.cardTitle}" was deleted from "${data.listTitle}"`;
      default:
        return `${type} activity occurred`;
    }
  };

  if (activities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            {isLoadingHistorical ? (
              <>
                <span className="inline-block w-2 h-2 bg-blue-500 rounded-full animate-spin"></span>
                Loading Historical Activities...
              </>
            ) : (
              <>Live Activity</>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">
            {isLoadingHistorical
              ? "Loading activities..."
              : "No recent activity"}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-none">
      <CardHeader className="pb-4 px-0">
        <CardTitle className="text-sm flex items-center gap-2">
          <span className="inline-block w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
          Live Activity ({activities.length})
          {isLoadingHistorical && (
            <span className="text-xs text-blue-500">Loading historical...</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        <div
          className="space-y-3"
          key={`activities-container-${activities.length}`}
        >
          {activities.map((activity, index) => (
            <div
              key={`${activity.id}-${index}`}
              className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 border"
            >
              <span className="text-lg">{getActivityIcon(activity.type)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-900">
                  {formatActivityMessage(activity)}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge
                    variant="secondary"
                    className={`text-xs ${getActivityColor(activity.type)}`}
                  >
                    {activity.type.replace("_", " ")}
                  </Badge>
                  <span className="text-xs text-gray-500">
                    {new Date(activity.timestamp).toLocaleString([], {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
