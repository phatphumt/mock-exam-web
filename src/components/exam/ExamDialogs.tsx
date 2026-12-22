"use client";

import React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { QuestionNavigator } from "./QuestionNavigator";
import type { ExamUiStrings } from "./exam-ui";

interface DialogState {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ResetDialog({
  open,
  onOpenChange,
  onConfirm,
  UI,
}: DialogState & { onConfirm: () => void; UI: ExamUiStrings }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{UI.confirmReset}</AlertDialogTitle>
          <AlertDialogDescription>{UI.confirmResetDesc}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{UI.cancel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {UI.reset}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function NavigatorDialog({
  open,
  onOpenChange,
  ...navigator
}: DialogState & Omit<React.ComponentProps<typeof QuestionNavigator>, "variant">) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[82vh] overflow-y-auto sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{navigator.UI.jumpGrid}</DialogTitle>
        </DialogHeader>
        <QuestionNavigator {...navigator} variant="compact" />
      </DialogContent>
    </Dialog>
  );
}
